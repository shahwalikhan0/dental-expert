import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import { nextInSeries, trailingNumber } from '@/lib/numbering'
import { holderCan } from '@/lib/rbac'
import { knownErrorResponse } from '@/lib/api-errors'
import { AUDIT_ACTIONS, recordAudit, requestContext } from '@/lib/audit'
import { checkPrescriptionWrite } from '@/lib/prescription-write'

// GET — list prescriptions
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requirePermission('clinical:read')
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const sp = request.nextUrl.searchParams
    const search = sp.get('search') || ''
    const patientId = sp.get('patientId') || ''
    const doctorId = sp.get('doctorId') || ''
    const page = parseInt(sp.get('page') || '1')
    const limit = parseInt(sp.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: any = { hospitalId }

    if (search) {
      where.OR = [
        { prescriptionNo: { contains: search, mode: 'insensitive' } },
        {
          patient: {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { patientId: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      ]
    }

    if (patientId) where.patientId = patientId
    if (doctorId) where.doctorId = doctorId

    const [prescriptions, total] = await Promise.all([
      prisma.prescription.findMany({
        where,
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              phone: true,
              dateOfBirth: true,
            },
          },
          doctor: { select: { id: true, firstName: true, lastName: true } },
          // Both are provenance for the reader: which wording this came from,
          // and what was being treated at the time.
          template: { select: { id: true, name: true } },
          treatment: {
            select: {
              id: true,
              treatmentNo: true,
              toothNumbers: true,
              procedure: { select: { name: true } },
            },
          },
          medications: {
            include: { medication: { select: { id: true, name: true, genericName: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.prescription.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: prescriptions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (err: any) {
    console.error('Error fetching prescriptions:', err)
    // Never `err.message`: a Prisma error carries the server's build path,
    // the ids and the query (bug report 12 Oct, finding 4).
    return (
      knownErrorResponse(err) ??
      NextResponse.json({ error: 'Failed to fetch prescriptions' }, { status: 500 })
    )
  }
}

// POST — create prescription
export async function POST(request: NextRequest) {
  const { error, hospitalId, user } = await requirePermission('clinical:write')
  if (error || !hospitalId || !user) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  /*
   * Prescribing is the same kind of act as signing a note, so it takes
   * `clinical:sign`, not `clinical:write` (bug report 12 Oct, finding 36):
   * a dental assistant writes clinical records but does not prescribe. Held by
   * dentists, and since 19 October by the clinic manager and the administrator,
   * who are supersets of every role they supervise.
   */
  if (!holderCan({ role: user.role, clinicalRole: user.clinicalRole }, 'clinical:sign')) {
    await recordAudit({
      hospitalId,
      userId: user.id,
      action: AUDIT_ACTIONS.ACCESS_DENIED,
      entityType: 'Permission',
      entityId: 'clinical:sign',
      newValues: { permission: 'clinical:sign', role: user.role, attempted: 'prescription' },
      ...requestContext(request.headers),
    })
    return NextResponse.json(
      { error: 'Only a dentist, the clinic manager or an administrator can write a prescription.' },
      { status: 403 }
    )
  }

  try {
    let body: any
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'The request was not valid JSON.' }, { status: 400 })
    }
    const { patientId } = body ?? {}

    if (!patientId || typeof patientId !== 'string') {
      return NextResponse.json(
        { error: 'Patient and at least one medication are required' },
        { status: 400 }
      )
    }

    // The patient. Allergies are hidden for now (19 Oct 2026); uncomment to bring them back. With them this
    // also selected `medicalHistory: { select: { allergies: true } }` for the check in
    // lib/prescription-write.ts.
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, hospitalId },
      select: { id: true },
    })
    if (!patient) {
      return NextResponse.json({ error: 'Patient not found' }, { status: 404 })
    }

    // The rows, the template, the treatment, the catalogue, the teeth and the
    // prescriber — the same checks an edit goes through (lib/prescription-write.ts).
    const checked = await checkPrescriptionWrite(body, {
      hospitalId,
      patientId,
      userId: user.id,
    })
    if (!checked.ok) return checked.response
    const { medications, ...fields } = checked.data

    /*
     * Numbered and written in one transaction, after every check above.
     *
     * The number used to be allocated before the staff lookup and before the
     * write, so every refused or failed request used up an RX number and left
     * a gap in the series. Inside the transaction, a write that fails rolls
     * the counter back with it.
     *
     * One counter per clinic per year, allocated atomically: two doctors
     * prescribing in the same second get two numbers rather than one number
     * and a unique-constraint failure.
     */
    const year = new Date().getFullYear()
    const prescription = await prisma.$transaction(async (tx) => {
      const prescriptionNo = await nextInSeries(tx, {
        hospitalId,
        prefix: `RX${year}`,
        width: 4,
        currentMax: async () => {
          const last = await tx.prescription.findFirst({
            where: { hospitalId, prescriptionNo: { startsWith: `RX${year}` } },
            orderBy: { prescriptionNo: 'desc' },
            select: { prescriptionNo: true },
          })
          return trailingNumber(last?.prescriptionNo, 4)
        },
      })

      return tx.prescription.create({
        data: {
          hospitalId,
          prescriptionNo,
          patientId,
          ...fields,
          medications: { create: medications },
        },
        include: {
          patient: { select: { patientId: true, firstName: true, lastName: true } },
          doctor: { select: { firstName: true, lastName: true } },
          template: { select: { id: true, name: true } },
          treatment: { select: { id: true, treatmentNo: true } },
          medications: true,
        },
      })
    })

    // A prescription is a clinical act with legal weight (finding 24). An
    // allergy clash the prescriber chose to override is the part of it most
    // likely to be asked about later, so it is recorded with the entry (while
    // the allergy check in lib/prescription-write.ts is switched off, there is
    // none to record).
    await recordAudit({
      hospitalId,
      userId: user.id,
      action: AUDIT_ACTIONS.PRESCRIPTION_CREATED,
      entityType: 'Prescription',
      entityId: prescription.id,
      newValues: {
        prescriptionNo: prescription.prescriptionNo,
        patientId,
        doctorId: fields.doctorId,
        medications: medications.map((m) => m.medicationName),
        templateId: fields.templateId,
        treatmentId: fields.treatmentId,
        // Allergies are hidden for now (19 Oct 2026); uncomment to bring them back.
        // ...(clashes.length > 0
        //   ? {
        //       allergyAcknowledged: true,
        //       allergyClashes: clashes.map((c) => ({
        //         drug: c.drug,
        //         allergy: c.allergy,
        //         note: c.note ?? null,
        //       })),
        //     }
        //   : {}),
      },
      ...requestContext(request.headers),
    })

    return NextResponse.json({ success: true, data: prescription }, { status: 201 })
  } catch (err: any) {
    console.error('Error creating prescription:', err)
    // Never `err.message` (finding 4): see the GET handler above.
    return (
      knownErrorResponse(err) ??
      NextResponse.json({ error: 'Failed to create prescription' }, { status: 500 })
    )
  }
}
