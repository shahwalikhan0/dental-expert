/**
 * Checking what a screen sent before it becomes a prescription.
 *
 * Shared by `POST /api/prescriptions` and `PUT /api/prescriptions/[id]`, so a
 * prescription that is corrected goes through exactly the checks it went
 * through when it was written. Two copies of these rules is how one side ends
 * up letting through what the other refuses — the history of lib/prescribing.ts
 * is that story told twice.
 *
 * Unlike lib/prescribing.ts this reads the database, so it is server-only.
 */
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { formatTeeth, parseTeeth } from '@/lib/teeth'
import { findDentist, NOT_A_DENTIST } from '@/lib/clinicians'
// Allergies are hidden for now (19 Oct 2026); uncomment to bring them back.
// import { describeAllergyClashes, prescriptionAllergyClashes } from '@/lib/prescribing'
import { prescriptionLinesRefusal, type PrescriptionLineInput } from '@/lib/prescribing'

/** One medicine as it is written to `PrescriptionMedication`: a copy, not a link. */
export interface PrescriptionLineWrite {
  medicationId: string | null
  medicationName: string
  dosage: string
  frequency: string
  duration: string
  route: string
  timing: string | null
  quantity: number | null
  instructions: string | null
}

/** Everything about a prescription but its patient and its number. */
export interface PrescriptionWrite {
  doctorId: string
  templateId: string | null
  treatmentId: string | null
  toothNumbers: string | null
  diagnosis: string | null
  notes: string | null
  validUntil: Date | null
  medications: PrescriptionLineWrite[]
}

/** The prescription being corrected, when this is an edit. */
export interface PrescriptionBeingEdited {
  doctorId: string
  templateId: string | null
  /** Catalogue entries already on it — see the deactivated-drug check below. */
  medicationIds: string[]
}

type Checked = { ok: true; data: PrescriptionWrite } | { ok: false; response: NextResponse }

const refuse = (error: string, status = 400): Checked => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
})

const optionalText = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null)

/**
 * The prescription this request describes, or the response that refuses it.
 *
 * `patientId` is the patient it is for, already checked by the caller: on a
 * new prescription it comes from the request, on an edit from the record.
 */
export async function checkPrescriptionWrite(
  body: any,
  {
    hospitalId,
    patientId,
    userId,
    editing,
  }: {
    hospitalId: string
    patientId: string
    userId: string
    editing?: PrescriptionBeingEdited
  }
): Promise<Checked> {
  const { diagnosis, notes, validUntil, medications, templateId, treatmentId, doctorId } =
    body ?? {}

  /*
   * Every row checked before anything is read or written.
   *
   * An empty row used to go straight to Prisma, which answered with a 500
   * whose message — returned to the browser — held the server's build path,
   * the clinic, patient and doctor ids and the whole query (finding 4). Now
   * it is a 400 that names the row and the field, in the words the screen
   * uses.
   */
  const lineRefusal = prescriptionLinesRefusal(medications)
  if (lineRefusal) return refuse(lineRefusal)
  const lines = medications as PrescriptionLineInput[]

  let validUntilDate: Date | null = null
  if (validUntil) {
    validUntilDate = new Date(validUntil)
    if (Number.isNaN(validUntilDate.getTime())) {
      return refuse('validUntil is not a date. Use YYYY-MM-DD.')
    }
  }

  /*
   * A template is optional, and a retired one is still a valid source.
   *
   * Only its existence in this clinic is checked. Nothing is read from it:
   * the medicines were copied onto the request by the screen that applied
   * it, and re-reading them here would reintroduce exactly the coupling this
   * design exists to avoid — a template edited tomorrow changing what was
   * prescribed today. An edit that keeps the template it already had is not
   * asked again.
   */
  if (templateId && templateId !== editing?.templateId) {
    const template = await prisma.prescriptionTemplate.findFirst({
      where: { id: templateId, hospitalId },
      select: { id: true },
    })
    if (!template) return refuse('Template not found', 404)
  }

  /*
   * A treatment, if one was named, must belong to this patient.
   *
   * Scoped by `patientId` as well as `hospitalId`: attaching Mrs Khan's
   * prescription to Mr Ahmed's extraction would put a wrong clinical reason
   * on a drug record, and it is the sort of thing a mistyped id does
   * silently.
   */
  let teethFromTreatment: string | null = null
  if (treatmentId) {
    const treatment = await prisma.treatment.findFirst({
      where: { id: treatmentId, hospitalId, patientId },
      select: { id: true, toothNumbers: true },
    })
    if (!treatment) return refuse('That treatment does not belong to this patient')
    teethFromTreatment = treatment.toothNumbers
  }

  /*
   * The catalogue entries the rows link to.
   *
   * Each must be this clinic's and still active: a drug retired from the
   * catalogue is refused here however it arrived — a stale screen, a
   * template saved before it was retired, a script (finding 48). The one
   * exception is an edit that keeps a medicine the prescription already had:
   * correcting the notes on last month's prescription must not mean taking
   * off a drug that was retired since. The generic name is read from here
   * rather than trusted from the request, because it is half of what the
   * allergy check below matches on.
   */
  const alreadyPrescribed = new Set(editing?.medicationIds ?? [])
  const linkedIds = [
    ...new Set(lines.map((m) => m.medicationId).filter((id): id is string => !!id)),
  ]
  const catalogue = linkedIds.length
    ? await prisma.medication.findMany({
        where: { hospitalId, id: { in: linkedIds } },
        select: { id: true, name: true, genericName: true, isActive: true },
      })
    : []
  const catalogueById = new Map(catalogue.map((m) => [m.id, m]))

  for (let i = 0; i < lines.length; i++) {
    const id = lines[i].medicationId as string | null | undefined
    if (!id) continue
    const entry = catalogueById.get(id)
    const label = `Medication ${i + 1} (${String(lines[i].medicationName).trim()})`
    if (!entry) return refuse(`${label} is not in this clinic's drug catalogue.`)
    if (!entry.isActive && !alreadyPrescribed.has(id)) {
      return refuse(
        `${label} has been deactivated in the drug catalogue and cannot be prescribed. Choose another medicine.`
      )
    }
  }

  // Allergies are hidden for now (19 Oct 2026); uncomment to bring them back.
  // With them the caller passes the patient's allergies in, and this returns
  // the clashes for the audit entry.
  // /*
  //  * The allergy check, on the server (finding 35).
  //  *
  //  * It existed only on the New Prescription screen, so the API, a template
  //  * or any other screen prescribed amoxicillin to a patient recorded as
  //  * allergic to penicillin with a 201 and no word. Same matching as the
  //  * screen (lib/prescribing.ts). Like the screen it does not refuse outright
  //  * — a prescriber may have a reason — but it will not go through unless
  //  * the request says, in so many words, that the prescriber has seen the
  //  * clash and means it.
  //  */
  // const clashes = prescriptionAllergyClashes(
  //   allergies,
  //   lines.map((m) => ({
  //     name: String(m.medicationName),
  //     genericName: m.medicationId
  //       ? (catalogueById.get(m.medicationId as string)?.genericName ?? null)
  //       : null,
  //   }))
  // )
  // const acknowledged = body.allergyAcknowledged === true
  // if (clashes.length > 0 && !acknowledged) {
  //   return {
  //     ok: false,
  //     response: NextResponse.json(
  //       {
  //         error: `This prescription clashes with a recorded allergy: ${describeAllergyClashes(clashes)}. Confirm to prescribe anyway.`,
  //         code: 'ALLERGY_CLASH',
  //         allergyClashes: clashes,
  //       },
  //       { status: 409 }
  //     ),
  //   }
  // }

  /*
   * The teeth, normalised through one parser.
   *
   * A new prescription falls back to the treatment's own teeth when the
   * screen sent none, so prescribing from a treatment records what was
   * treated without the dentist retyping it. An edit does not: the form
   * shows the teeth it sends, and none is an answer. `formatTeeth` drops
   * anything that is not a permanent FDI tooth rather than storing it — see
   * lib/teeth.ts.
   */
  const toothNumbers =
    formatTeeth(parseTeeth(body?.toothNumbers)) ??
    (editing ? null : formatTeeth(parseTeeth(teethFromTreatment)))

  /*
   * The prescriber.
   *
   * Chosen on the form now, so a prescription written at the chair by the
   * assistant's hands, or by the manager for a dentist who has left the room,
   * carries the name of the dentist who decided it. A chosen one must be an
   * active dentist of this clinic, the rule every other dentist picker's
   * route applies. An edit that leaves the prescriber alone is not asked
   * again: the dentist who wrote it may have left since, and that is no
   * reason to refuse a corrected dosage. Left out on a new prescription, it
   * is whoever is signed in, as it always was.
   */
  let prescriberId: string
  if (doctorId !== undefined && doctorId !== null && doctorId !== '') {
    if (typeof doctorId !== 'string') return refuse(NOT_A_DENTIST)
    if (doctorId === editing?.doctorId) {
      prescriberId = doctorId
    } else {
      const dentist = await findDentist(hospitalId, doctorId)
      if (!dentist) return refuse(NOT_A_DENTIST)
      prescriberId = dentist.id
    }
  } else if (editing) {
    prescriberId = editing.doctorId
  } else {
    const staff = await prisma.staff.findFirst({
      where: { userId, hospitalId },
      select: { id: true },
    })
    if (!staff) return refuse('Doctor staff record not found')
    prescriberId = staff.id
  }

  return {
    ok: true,
    data: {
      doctorId: prescriberId,
      templateId: templateId || null,
      treatmentId: treatmentId || null,
      toothNumbers,
      diagnosis: optionalText(diagnosis),
      notes: optionalText(notes),
      validUntil: validUntilDate,
      medications: lines.map((m) => ({
        medicationId: (m.medicationId as string | null | undefined) || null,
        medicationName: String(m.medicationName).trim(),
        dosage: String(m.dosage).trim(),
        frequency: String(m.frequency).trim(),
        duration: String(m.duration).trim(),
        route: (typeof m.route === 'string' && m.route.trim()) || 'Oral',
        timing: (typeof m.timing === 'string' && m.timing.trim()) || null,
        quantity:
          m.quantity === undefined || m.quantity === null || m.quantity === ''
            ? null
            : Number(m.quantity),
        instructions: (typeof m.instructions === 'string' && m.instructions.trim()) || null,
      })),
    },
  }
}

/**
 * One medicine as the audit trail records it: "Amoxil 500mg — 1 tablet,
 * 3 times a day, 5 days". The rows are replaced on every edit, so comparing
 * ids would call every save a change; this compares what the patient is told.
 */
export function prescriptionLineSummary(
  line: Pick<
    PrescriptionLineWrite,
    'medicationName' | 'dosage' | 'frequency' | 'duration' | 'route' | 'timing' | 'quantity'
  > & { instructions?: string | null }
): string {
  const how = [
    line.dosage,
    line.frequency,
    line.duration,
    line.route,
    line.timing,
    line.quantity != null ? `qty ${line.quantity}` : null,
    line.instructions,
  ]
    .filter(Boolean)
    .join(', ')
  return `${line.medicationName} — ${how}`
}
