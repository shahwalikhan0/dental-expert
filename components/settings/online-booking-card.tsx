'use client'

import { useEffect, useState } from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormSection } from '@/components/ui/form-section'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useOrigin } from '@/hooks/use-origin'
import { useToast } from '@/hooks/use-toast'
import { portalLoginPath, portalLoginUrl } from '@/lib/portal/links'

/**
 * Online booking, on the clinic's settings page.
 *
 * It replaced a "Patient Portal" card that offered a login URL at a time when
 * no `/portal` page existed. What the switch controls is the booking page, so
 * that is what this card says, and the link it offers is one you can click.
 *
 * The portal has since been built, and its sign-in link is shown here too, in
 * full (the owner, 23 November 2026). It is not behind the switch: a patient
 * signs in with a password the desk issued them, whether or not the clinic
 * takes bookings online.
 *
 * It saves itself rather than joining the page's big Save. The switch and the
 * rules belong together — turning booking on while the notice period failed to
 * save is exactly the state worth making impossible — and they are written by
 * one endpoint in one transaction.
 */
interface BookingState {
  enabled: boolean
  slug: string
  minimumNoticeHours: number
  horizonDays: number
  maxOpenPerPhone: number
}

export function OnlineBookingCard() {
  const { toast } = useToast()
  const [state, setState] = useState<BookingState | null>(null)
  const [saving, setSaving] = useState(false)
  // Empty until the page is in the browser — see `useOrigin`.
  const origin = useOrigin()

  useEffect(() => {
    fetch('/api/settings/booking')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.data && setState(data.data))
      .catch(() => undefined)
  }, [])

  if (!state) return null

  const set = <K extends keyof BookingState>(key: K, value: BookingState[K]) =>
    setState((current) => (current ? { ...current, [key]: value } : current))

  const bookingUrl = `${origin}/book/${state.slug}`
  const portalUrl = portalLoginUrl(origin, state.slug)

  const save = async () => {
    setSaving(true)
    try {
      const response = await fetch('/api/settings/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: state.enabled,
          minimumNoticeHours: state.minimumNoticeHours,
          horizonDays: state.horizonDays,
          maxOpenPerPhone: state.maxOpenPerPhone,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        toast({
          title: 'Not saved',
          description: data.error || 'The booking settings were not saved.',
          variant: 'destructive',
        })
        return
      }

      if (data.data) setState(data.data)
      toast({ title: 'Saved', description: 'Online booking settings updated.' })
    } catch {
      toast({
        title: 'Not saved',
        description: 'The booking settings were not saved.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormSection
      title="Online booking"
      description="A public page where patients book their own appointments. Link it from your website."
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <Label htmlFor="onlineBookingEnabled">Accept bookings online</Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Bookings arrive unconfirmed, for the desk to confirm by telephone.
            </p>
          </div>
          <Switch
            id="onlineBookingEnabled"
            checked={state.enabled}
            onCheckedChange={(v) => set('enabled', v)}
          />
        </div>

        {state.enabled && state.slug && (
          <div className="space-y-2 rounded-xl bg-muted/60 p-4">
            <p className="text-sm font-semibold">Your booking page</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded-lg border bg-background p-2 text-xs">
                {bookingUrl}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Copy the booking page address"
                onClick={() => {
                  navigator.clipboard.writeText(bookingUrl)
                  toast({ title: 'Copied', description: 'Booking address copied.' })
                }}
              >
                <Copy className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Open the booking page"
                asChild
              >
                <a href={`/book/${state.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Anyone can book from this page. Somebody the clinic does not know arrives as a
              walk-in, for you to register or discard.
            </p>
          </div>
        )}

        {state.slug && (
          <div className="space-y-2 rounded-xl bg-muted/60 p-4">
            <p className="text-sm font-semibold">Patient portal sign-in</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded-lg border bg-background p-2 text-xs">
                {portalUrl}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Copy the patient portal sign-in address"
                onClick={() => {
                  navigator.clipboard.writeText(portalUrl)
                  toast({ title: 'Copied', description: 'Portal sign-in address copied.' })
                }}
              >
                <Copy className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Open the patient portal sign-in page"
                asChild
              >
                <a href={portalLoginPath(state.slug)} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Patients sign in here to see their own appointments, treatments, prescriptions and
              bills, with the password given to them from Portal access on their record.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="minimumNoticeHours">Least notice (hours)</Label>
            <Input
              id="minimumNoticeHours"
              type="number"
              min={0}
              max={72}
              value={state.minimumNoticeHours}
              onChange={(e) => set('minimumNoticeHours', parseInt(e.target.value) || 0)}
            />
            <p className="text-muted-foreground text-xs">
              Anything sooner has to be telephoned in.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="horizonDays">Book up to (days ahead)</Label>
            <Input
              id="horizonDays"
              type="number"
              min={1}
              max={365}
              value={state.horizonDays}
              onChange={(e) => set('horizonDays', parseInt(e.target.value) || 1)}
            />
            <p className="text-muted-foreground text-xs">The last day the page will offer.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxOpenPerPhone">Bookings per number</Label>
            <Input
              id="maxOpenPerPhone"
              type="number"
              min={1}
              max={20}
              value={state.maxOpenPerPhone}
              onChange={(e) => set('maxOpenPerPhone', parseInt(e.target.value) || 1)}
            />
            <p className="text-muted-foreground text-xs">
              How many one phone number may hold at once.
            </p>
          </div>
        </div>

        {/* This section saves itself, so its button sits with its fields
            rather than in the page's sticky bar. */}
        <div className="flex justify-end border-t pt-4">
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save booking settings'}
          </Button>
        </div>
      </div>
    </FormSection>
  )
}
