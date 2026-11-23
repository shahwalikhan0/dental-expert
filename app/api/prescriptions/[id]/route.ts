import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import { knownErrorResponse } from '@/lib/api-errors'
import { AUDIT_ACTIONS, diffValues, recordAudit, requestContext } from '@/lib/audit'
import { holderCan } from '@/lib/rbac'
import { checkPrescriptionWrite, prescriptionLineSummary } from '@/lib/prescription-write'

// GET — single prescription with medications
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requirePermission('clinical:read')
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const prescription = await prisma.prescription.findFirst({
      where: { id, hospitalId },
      include: {
        patient: {
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            dateOfBirth: true,
            gender: true,
            address: true,
            city: true,
            medicalHistory: {
              // What the printed sheet's Clinical History column lists.
              select: {
                // allergies: true, // Allergies are hidden for now (19 Oct 2026); uncomment to bring them back.
                conditions: true,
                currentMedications: true,
                isPregnant: true,
                pregnancyWeeks: true,
                previousDentalWork: true,
              },
            },
          },
        },
        doctor: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            specialization: true,
            licenseNumber: true,
          },
        },
        medications: {
          include: { medication: { select: { id: true, name: true, genericName: true } } },
        },
        // Provenance for the reader of the record: the wording it started
        // from, and what was being treated at the time. Neither is the source
        // of the medicines below — those were copied at issue.
        template: { select: { id: true, name: true } },
        treatment: {
          select: {
            id: true,
            treatmentNo: true,
            procedure: { select: { name: true } },
          },
        },
      },
    })

    if (!prescription) {
      return NextResponse.json({ error: 'Prescription not found' }, { status: 404 })
    }

    // Also fetch hospital info for the print view
    const hospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: {
        name: true,
        tagline: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        state: true,
        postalCode: true,
        logo: true,
        registrationNo: true,
      },
    })

    return NextResponse.json({ success: true, data: prescription, hospital })
  } catch (err: any) {
    console.error('Error fetching prescription:', err)
    // Never `err.message`: it carries Prisma's query and the server's paths.
    return (
      knownErrorResponse(err) ??
      NextResponse.json({ error: 'Failed to fetch prescription' }, { status: 500 })
    )
  }
}

/** What the audit trail compares before and after an edit. */
function auditable(rx: {
  doctorId: string
  templateId: string | null
  treatmentId: string | null
  toothNumbers: string | null
  diagnosis: string | null
  notes: string | null
  validUntil: Date | null
  medications: Parameters<typeof prescriptionLineSummary>[0][]
}): Record<string, unknown> {
  return {
    doctorId: rx.doctorId,
    templateId: rx.templateId,
    treatmentId: rx.treatmentId,
    toothNumbers: rx.toothNumbers,
    diagnosis: rx.diagnosis,
    notes: rx.notes,
    validUntil: rx.validUntil ? rx.validUntil.toISOString().slice(0, 10) : null,
    medications: rx.medications.map(prescriptionLineSummary).join('; '),
  }
}

// PUT — correct a prescription
//
// The same permission as writing one, and the same checks
// (lib/prescription-write.ts): correcting a prescription is prescribing again.
// Its medicines are replaced rather than patched — they are copies made at
// issue, never links to the catalogue, so the edited list is copied the same
// way — and the audit entry keeps what it said before.
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, user } = await requirePermission('clinical:write')
  if (error || !hospitalId || !user) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // `clinical:sign`, as for POST: a dental assistant writes clinical records
  // but does not prescribe, so they do not rewrite a prescription either.
  if (!holderCan({ role: user.role, clinicalRole: user.clinicalRole }, 'clinical:sign')) {
    await recordAudit({
      hospitalId,
      userId: user.id,
      action: AUDIT_ACTIONS.ACCESS_DENIED,
      entityType: 'Permission',
      entityId: 'clinical:sign',
      newValues: { permission: 'clinical:sign', role: user.role, attempted: 'prescription edit' },
      ...requestContext(request.headers),
    })
    return NextResponse.json(
      { error: 'Only a dentist, the clinic manager or an administrator can edit a prescription.' },
      { status: 403 }
    )
  }

  try {
    const { id } = await params
    let body: any
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'The request was not valid JSON.' }, { status: 400 })
    }

    const existing = await prisma.prescription.findFirst({
      where: { id, hospitalId },
      include: { medications: { orderBy: { createdAt: 'asc' } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Prescription not found' }, { status: 404 })
    }

    // The patient is what the prescription is; moving it to somebody else
    // would leave the first patient's history without a record of what they
    // were given. The wrong patient is a prescription to delete and rewrite.
    if (body?.patientId !== undefined && body.patientId !== existing.patientId) {
      return NextResponse.json(
        {
          error:
            'A prescription cannot be moved to another patient. Delete it and write a new one for the right patient.',
        },
        { status: 400 }
      )
    }

    const checked = await checkPrescriptionWrite(body, {
      hospitalId,
      patientId: existing.patientId,
      userId: user.id,
      editing: {
        doctorId: existing.doctorId,
        templateId: existing.templateId,
        medicationIds: existing.medications
          .map((m) => m.medicationId)
          .filter((m): m is string => !!m),
      },
    })
    if (!checked.ok) return checked.response
    const { medications, ...fields } = checked.data

    // The old rows go and the new ones are written together, so a failure
    // part-way never leaves a prescription with no medicines, or with both.
    const prescription = await prisma.$transaction(async (tx) => {
      await tx.prescriptionMedication.deleteMany({ where: { prescriptionId: id } })
      return tx.prescription.update({
        where: { id, hospitalId },
        data: { ...fields, medications: { create: medications } },
        include: {
          patient: { select: { patientId: true, firstName: true, lastName: true } },
          doctor: { select: { firstName: true, lastName: true } },
          template: { select: { id: true, name: true } },
          treatment: { select: { id: true, treatmentNo: true } },
          medications: true,
        },
      })
    })

    const change = diffValues(auditable(existing), auditable({ ...fields, medications }))
    if (change.changed.length > 0) {
      await recordAudit({
        hospitalId,
        userId: user.id,
        action: AUDIT_ACTIONS.PRESCRIPTION_UPDATED,
        entityType: 'Prescription',
        entityId: id,
        oldValues: { prescriptionNo: existing.prescriptionNo, ...change.before },
        newValues: { prescriptionNo: existing.prescriptionNo, ...change.after },
        ...requestContext(request.headers),
      })
    }

    return NextResponse.json({ success: true, data: prescription })
  } catch (err: any) {
    console.error('Error updating prescription:', err)
    // Never `err.message`: it carries Prisma's query and the server's paths.
    return (
      knownErrorResponse(err) ??
      NextResponse.json({ error: 'Failed to update prescription' }, { status: 500 })
    )
  }
}

// DELETE — delete prescription
//
// `clinical:delete`, as for every other clinical record, not `clinical:write`.
// It used to be write, so a dental assistant — who may not write a
// prescription — could destroy a dentist's, and nothing recorded that they had
// (bug report 16 Oct, finding 4).
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, hospitalId, user } = await requirePermission('clinical:delete')
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const existing = await prisma.prescription.findFirst({
      where: { id, hospitalId },
      include: {
        medications: {
          select: {
            medicationName: true,
            dosage: true,
            frequency: true,
            duration: true,
            quantity: true,
          },
        },
      },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Prescription not found' }, { status: 404 })
    }

    await prisma.prescription.delete({ where: { id } })

    // Recorded with what it said, since the row itself is gone.
    void recordAudit({
      hospitalId,
      userId: user?.id ?? null,
      action: AUDIT_ACTIONS.PRESCRIPTION_DELETED,
      entityType: 'Prescription',
      entityId: id,
      oldValues: {
        prescriptionNo: existing.prescriptionNo,
        patientId: existing.patientId,
        doctorId: existing.doctorId,
        diagnosis: existing.diagnosis,
        medications: existing.medications,
      },
      ...requestContext(request.headers),
    })

    return NextResponse.json({ success: true, message: 'Prescription deleted' })
  } catch (err: any) {
    console.error('Error deleting prescription:', err)
    // Never `err.message`: it carries Prisma's query and the server's paths.
    return (
      knownErrorResponse(err) ??
      NextResponse.json({ error: 'Failed to delete prescription' }, { status: 500 })
    )
  }
}
