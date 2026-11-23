'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Building2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'

/**
 * Signing in to read your own record.
 *
 * Two fields and no third option. There is no "register", because accounts are
 * issued at the desk, and no "forgot password", because there is nothing to
 * send a reset to — `Patient.email` is optional and mostly empty, and a reset
 * by SMS would be a second identity system for the one this design exists to
 * avoid. Somebody locked out telephones the clinic, which is a person who can
 * see them and reissue in one click.
 */
function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const clinic = params.get('clinic') ?? ''
  const { toast } = useToast()

  const [patientId, setPatientId] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  // Which clinic the link is for, by name. A patient handed a link with the
  // clinic cut off, or mistyped, used to see a sign-in form that could only
  // ever refuse them; now they are told the link is wrong before they try.
  const [clinicName, setClinicName] = useState<string | null>(null)
  const [clinicMissing, setClinicMissing] = useState(false)

  useEffect(() => {
    if (!clinic) return
    let cancelled = false
    fetch(`/api/public/${encodeURIComponent(clinic)}`)
      .then(async (res) => {
        if (cancelled) return
        if (res.status === 404) {
          setClinicMissing(true)
          return
        }
        if (res.ok) {
          const data = await res.json().catch(() => null)
          if (!cancelled && data?.name) setClinicName(data.name)
        }
      })
      .catch(() => {
        /* the form still works; the name is a courtesy */
      })
    return () => {
      cancelled = true
    }
  }, [clinic])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await fetch('/api/portal/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clinic, patientId, password }),
      })
      const result = await res.json()
      if (!res.ok) {
        toast({
          variant: 'destructive',
          title: 'Sign-in failed',
          description: result.error || 'Could not sign you in.',
        })
        return
      }
      // Straight to the password screen when the desk issued this one, because
      // a password somebody at the clinic has seen is not yet the patient's.
      router.push(result.mustChangePassword ? '/portal/password' : '/portal')
      router.refresh()
    } catch {
      toast({
        variant: 'destructive',
        title: 'Sign-in failed',
        description: 'Could not reach the clinic. Please check your connection.',
      })
    } finally {
      setBusy(false)
    }
  }

  if (clinicMissing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>This link is not complete</CardTitle>
          <CardDescription>
            We could not find the clinic this link is for. Please use the full link your clinic gave
            you, or telephone them for it.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!clinic) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Which clinic?</CardTitle>
          <CardDescription>
            This page needs to know which clinic you are signing in to. Please use the link your
            clinic gave you, or telephone them for it.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="space-y-1">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <Building2 className="h-6 w-6 text-primary" />
        </div>
        <CardTitle className="text-center">Your records</CardTitle>
        {clinicName && (
          <p className="text-center text-sm font-medium text-foreground">{clinicName}</p>
        )}
        <CardDescription className="text-center">
          Sign in with the patient number and password your clinic gave you.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="patientId">Patient number</Label>
            <Input
              id="patientId"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              autoComplete="username"
              placeholder="The number on your receipt"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sign in
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Forgotten your password? Telephone the clinic and they will issue a new one.
          </p>
        </form>
      </CardContent>
    </Card>
  )
}

export default function PortalLoginPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-12">
      <div className="w-full">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  )
}
