'use client'

import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { BackLink, useTrail } from '@/components/ui/trail'
import { PageSkeleton } from '@/components/ui/page-skeleton'
import { PageHeader } from '@/components/ui/page-header'
import { Badge } from '@/components/ui/badge'
import { LoadFailed } from '@/components/ui/load-failed'
import { formatCurrency } from '@/lib/i18n/format'
import { displayDate } from '@/lib/dates'
import { AGEING_BUCKETS } from '@/lib/ageing'
import type { Ledger } from '@/lib/ledger'
import { usePrint } from '@/hooks/use-print'
import { PrintDocument } from '@/components/print/print-document'
import { PrintButton } from '@/components/print/print-button'
import { StatementPrint } from '@/components/print/templates/statement-print'
import { Receipt, Wallet, Scale } from 'lucide-react'
import { formatPhone } from '@/lib/utils'

/**
 * The statement — one page, addressed to whoever settles the bill.
 *
 * A practice does not chase debt with a list of invoices; it sends a
 * statement: every charge and every payment since the account was last clear,
 * the balance at the bottom, and how old that balance is. This application
 * could print an invoice and a receipt and had nothing that said "this is
 * where we stand".
 *
 * `?family=true` prints the whole account — the mother and her three children
 * on one page, which is the reason a guarantor exists. It is a deliberate
 * choice rather than the default: two people sharing a payer have not thereby
 * agreed to see each other's treatment costs.
 */

interface Family {
  guarantorId: string
  isShared: boolean
  members: { id: string; firstName: string; lastName: string; patientId: string }[]
}

interface StatementData extends Ledger {
  patient: {
    id: string
    patientId: string
    firstName: string
    lastName: string
    phone: string
    email: string | null
    address: string | null
    city: string | null
  }
  family: Family | null
  scope: 'patient' | 'family'
}

interface Clinic {
  name: string
  address: string | null
  city: string | null
  phone: string | null
  email: string | null
}

export default function PatientStatementPage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const family = searchParams.get('family') === 'true'
  const trail = useTrail('Statement')

  const [data, setData] = useState<StatementData | null>(null)
  const [clinic, setClinic] = useState<Clinic | null>(null)
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      try {
        const [ledgerRes, clinicRes] = await Promise.all([
          fetch(`/api/patients/${params.id}/ledger?family=${family}`),
          // Not /api/settings/clinic: that needs `settings:read`, which the desk
          // printing a statement does not hold. See ClinicLetterhead.
          fetch('/api/settings/print'),
        ])

        if (!cancelled && ledgerRes.ok) setData(await ledgerRes.json())
        // The clinic's own letterhead is a nicety. A statement without it is
        // still a statement, so a failure here does not fail the page.
        if (!cancelled && clinicRes.ok) {
          const payload = await clinicRes.json()
          setClinic(payload.clinic ?? null)
        }
      } catch {
        // `data` stays empty: the page says it could not load, with a retry.
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [params.id, family, reload])

  const printing = usePrint({
    documentTitle: data ? `Statement ${data.patient.patientId}` : 'Statement',
  })

  if (loading) return <PageSkeleton variant="detail" />

  if (!data) {
    return (
      <div className="space-y-4">
        <BackLink fallback={`/patients/${params.id}`} fallbackLabel="Patient" trail={trail} />
        <LoadFailed what="this statement" onRetry={() => setReload((n) => n + 1)} />
      </div>
    )
  }

  const { patient, summary, entries, ageing } = data
  const addressedTo =
    data.scope === 'family' && data.family
      ? data.family.members.find((member) => member.id === data.family?.guarantorId)
      : patient

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* What goes on paper: a template, not this page. */}
      <PrintDocument printing={printing}>
        <StatementPrint statement={data} clinicPhone={clinic?.phone} />
      </PrintDocument>

      <PageHeader
        title="Statement"
        description={`${patient.firstName} ${patient.lastName} · ${patient.patientId}`}
        badges={data.scope === 'family' ? <Badge variant="info">Family account</Badge> : null}
        back={
          <BackLink
            fallback={`/patients/${params.id}?tab=billing`}
            fallbackLabel="Patient"
            trail={trail}
          />
        }
        actions={<PrintButton printing={printing} />}
      />

      {/* Where the account stands, before the lines that make it up. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryTile icon={Receipt} label="Total charged" value={formatCurrency(summary.charged)} />
        <SummaryTile icon={Wallet} label="Total paid" value={formatCurrency(summary.paid)} />
        <SummaryTile
          icon={Scale}
          label="Balance due"
          value={formatCurrency(summary.balance)}
          tone={summary.balance > 0 ? 'owed' : 'clear'}
        />
      </div>

      {/* The statement as it reads on paper: a preview of the printed page. */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b pb-6">
          <div>
            <h1 className="text-xl font-semibold">{clinic?.name ?? 'Statement'}</h1>
            {clinic && (
              <p className="mt-1 text-sm text-muted-foreground">
                {[clinic.address, clinic.city].filter(Boolean).join(', ')}
                {clinic.phone && <br />}
                {formatPhone(clinic.phone)}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Statement
            </p>
            <p className="text-sm">{displayDate(new Date())}</p>
          </div>
        </header>

        <section className="grid gap-6 border-b py-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Account holder
            </p>
            <p className="mt-1 font-medium">
              {addressedTo?.firstName} {addressedTo?.lastName}
            </p>
            <p className="text-sm text-muted-foreground">{patient.patientId}</p>
            {patient.address && (
              <p className="mt-1 text-sm text-muted-foreground">
                {[patient.address, patient.city].filter(Boolean).join(', ')}
              </p>
            )}
            <p className="text-sm text-muted-foreground">{formatPhone(patient.phone)}</p>
          </div>

          {data.scope === 'family' && data.family && data.family.members.length > 1 && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Covering treatment for
              </p>
              <ul className="mt-1 space-y-0.5 text-sm">
                {data.family.members.map((member) => (
                  <li key={member.id}>
                    {member.firstName} {member.lastName}{' '}
                    <span className="text-muted-foreground">({member.patientId})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="-mx-6 overflow-x-auto px-6 sm:-mx-8 sm:px-8">
          <table className="mt-6 w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2.5 font-medium">Date</th>
                <th className="py-2.5 font-medium">Reference</th>
                <th className="py-2.5 font-medium">Detail</th>
                <th className="py-2.5 text-right font-medium">Charge</th>
                <th className="py-2.5 text-right font-medium">Paid</th>
                <th className="py-2.5 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Nothing has been charged to this account.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr key={`${entry.kind}-${entry.id}`} className="border-b last:border-0">
                    <td className="py-2 whitespace-nowrap">{displayDate(entry.date)}</td>
                    <td className="py-2">{entry.reference}</td>
                    <td className="py-2">{entry.description}</td>
                    <td className="py-2 text-right tabular-nums">
                      {entry.debit > 0
                        ? formatCurrency(entry.debit)
                        : entry.debit < 0
                          ? `−${formatCurrency(-entry.debit)}`
                          : ''}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {entry.credit > 0 ? formatCurrency(entry.credit) : ''}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {formatCurrency(entry.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <section className="mt-6 flex flex-wrap justify-end gap-10 border-t pt-6">
          {ageing.total > 0 && (
            <div className="text-sm">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Days past due
              </p>
              <table className="border-collapse">
                <tbody>
                  {AGEING_BUCKETS.map((bucket) => (
                    <tr key={bucket.key}>
                      <td className="py-0.5 pr-6 text-muted-foreground">{bucket.label}</td>
                      <td className="py-0.5 text-right tabular-nums">
                        {formatCurrency(ageing[bucket.key])}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <dl className="min-w-[14rem] space-y-1 text-sm">
            <Row label="Total charged" value={summary.charged} />
            <Row label="Total paid" value={summary.paid} />
            {summary.refunded > 0 && <Row label="Refunded" value={summary.refunded} />}
            {/* A bill refunded in full is a charge reversed, not a debt. Shown
                so the lines above still add up to the balance below. */}
            {summary.reversed > 0 && <Row label="Charges reversed" value={-summary.reversed} />}
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <dt>Balance due</dt>
              <dd className="tabular-nums">{formatCurrency(summary.balance)}</dd>
            </div>
          </dl>
        </section>

        {summary.balance > 0 && clinic?.phone && (
          <p className="mt-6 text-sm text-muted-foreground">
            To settle this balance or arrange instalments, please call {formatPhone(clinic.phone)}.
          </p>
        )}
      </div>
    </div>
  )
}

/** One of the three figures above the statement, styled like every index page's tiles. */
function SummaryTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  /** The balance: amber while something is owed, green once it is clear. */
  tone?: 'owed' | 'clear'
}) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border bg-card p-5 shadow-sm">
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          tone === 'owed'
            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
            : tone === 'clear'
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              : 'bg-primary/10 text-primary'
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{formatCurrency(value)}</dd>
    </div>
  )
}
