'use client'

import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { dateRangePresets } from '@/lib/billing-utils'
import { cn } from '@/lib/utils'

export interface ReportPeriodProps {
  /** A preset from `dateRangePresets` (lib/billing-utils.ts), or `'custom'`. */
  preset: string
  /** The days on screen, `YYYY-MM-DD` — `''` only until the first report arrives. */
  from: string
  to: string
  onPresetChange: (preset: string) => void
  /** Both ends at once, so typing one date is one fetch and the other end stays. */
  onRangeChange: (from: string, to: string) => void
  className?: string
}

/**
 * A report's period: the preset select and, always beside it, the two dates it
 * stands for.
 *
 * The reports opened on "This month" with the date fields hidden until
 * "Custom range" was chosen, so the screen never said which days it was
 * showing. The dates are the server's — it works a preset out on the clinic's
 * calendar and sends the days back (`range` on the report routes) — and typing
 * in either field turns the preset into a custom range.
 */
export function ReportPeriod({
  preset,
  from,
  to,
  onPresetChange,
  onRangeChange,
  className,
}: ReportPeriodProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Select value={preset} onValueChange={onPresetChange}>
        <SelectTrigger className="w-[160px]" aria-label="Report period">
          <SelectValue placeholder="Select period" />
        </SelectTrigger>
        <SelectContent>
          {dateRangePresets.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        type="date"
        value={from}
        max={to || undefined}
        onChange={(e) => e.target.value && onRangeChange(e.target.value, to || e.target.value)}
        className="w-[150px]"
        aria-label="Period from"
      />
      <span className="text-sm text-muted-foreground" aria-hidden="true">
        to
      </span>
      <Input
        type="date"
        value={to}
        min={from || undefined}
        onChange={(e) => e.target.value && onRangeChange(from || e.target.value, e.target.value)}
        className="w-[150px]"
        aria-label="Period to"
      />
    </div>
  )
}
