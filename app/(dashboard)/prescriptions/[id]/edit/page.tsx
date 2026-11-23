'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { ClipboardList } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadFailed } from '@/components/ui/load-failed'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import {
  PrescriptionForm,
  type PrescriptionToEdit,
} from '@/components/prescriptions/prescription-form'
import { readJson } from '@/lib/toast-utils'

/**
 * Correct a prescription.
 *
 * The New Prescription form, opened on this one (see PrescriptionForm). The
 * form only renders once the prescription has loaded, so it starts from what
 * was saved rather than from blank fields filled in a moment later — a save
 * pressed in between would have replaced the medicines with nothing.
 */
export default function EditPrescriptionPage() {
  const params = useParams()
  const id = params.id as string
  const [prescription, setPrescription] = useState<PrescriptionToEdit | null>(null)
  const [loading, setLoading] = useState(true)
  /** Why there is no prescription to edit: it does not exist, or it did not load. */
  const [problem, setProblem] = useState<'not-found' | 'failed' | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setProblem(null)
    try {
      const res = await fetch(`/api/prescriptions/${id}`)
      if (res.status === 404) {
        setProblem('not-found')
        return
      }
      const result = await readJson<{ data: PrescriptionToEdit }>(res)
      setPrescription(result.data)
    } catch (error) {
      console.error('Error loading prescription:', error)
      setProblem('failed')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (loading && !prescription) {
    return <PageSkeleton variant="form" />
  }

  if (problem === 'failed' && !prescription) {
    return <LoadFailed what="this prescription" onRetry={load} />
  }

  if (!prescription) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Prescription not found"
        description="It may have been deleted, or the link is wrong."
        actionLabel="Go to prescriptions"
        actionHref="/prescriptions"
      />
    )
  }

  return <PrescriptionForm key={prescription.id} existing={prescription} />
}
