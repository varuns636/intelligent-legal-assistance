import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Logo } from '../components/layout/Logo'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Input } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { useAppData } from '../context/AppDataContext'
import { cn } from '../utils/format'

/*
 * DEMO login and registration.
 * - No account is created and no password is checked or saved.
 * - We only remember the user's name (in sessionStorage) so the app can greet them.
 * Real authentication will be added with the backend.
 */
export function LoginPage() {
  const { userName, login } = useAppData()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  // Already logged in? Go straight to the dashboard.
  if (userName !== '') {
    return <Navigate to="/" replace />
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page

    if (mode === 'register' && name.trim() === '') {
      setErrorMessage('Please enter your name.')
      return
    }
    if (!email.includes('@')) {
      setErrorMessage('Please enter a valid email address.')
      return
    }
    if (password === '') {
      setErrorMessage('Please enter a password.')
      return
    }

    // When logging in we only have the email, so we use the part before "@" as the name.
    const displayName = mode === 'register' ? name.trim() : email.split('@')[0]
    login(displayName)
  }

  function switchMode(newMode: 'login' | 'register') {
    setMode(newMode)
    setErrorMessage('')
  }

  const tabClass = (isActive: boolean) =>
    cn('flex-1 rounded-md py-2 text-sm font-medium', isActive ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink')

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        <Card className="p-6">
          <div className="mb-6 flex gap-1 rounded-lg bg-subtle p-1">
            <button type="button" className={tabClass(mode === 'login')} onClick={() => switchMode('login')}>
              Login
            </button>
            <button type="button" className={tabClass(mode === 'register')} onClick={() => switchMode('register')}>
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <Field label="Full name" htmlFor="name">
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </Field>
            )}
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </Field>

            {errorMessage && (
              <p className="text-sm text-danger" role="alert">
                {errorMessage}
              </p>
            )}

            <Button type="submit" className="w-full">
              {mode === 'login' ? 'Login' : 'Create account'}
            </Button>
          </form>
        </Card>

        <Notice tone="caution" className="mt-4">
          Demo only: no real account is created and your password is not checked or saved.
        </Notice>
      </div>
    </div>
  )
}
