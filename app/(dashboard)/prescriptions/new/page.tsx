'use client'

import { PrescriptionForm } from '@/components/prescriptions/prescription-form'

/**
 * Write a prescription. The form is shared with Edit
 * (components/prescriptions/prescription-form.tsx), so the two cannot drift.
 */
export default function NewPrescriptionPage() {
  return <PrescriptionForm />
}
