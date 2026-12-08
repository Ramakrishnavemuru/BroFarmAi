import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { authApi } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/button'

const fields = z.object({
  username: z.string().optional(),
  email: z.string().optional(),
  identifier: z.string().optional(),
  password: z.string(),
})
type FormFields = z.infer<typeof fields>

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const schema = fields.superRefine((value, issue) => {
    if (mode === 'register') {
      if (!/^[A-Za-z0-9_]{3,30}$/.test(value.username || '')) issue.addIssue({ code: 'custom', path: ['username'], message: 'Use 3–30 letters, numbers, or underscores.' })
      if (!z.email().safeParse(value.email).success) issue.addIssue({ code: 'custom', path: ['email'], message: 'Enter a valid email address.' })
      if (value.password.length < 12 || value.password.length > 128) issue.addIssue({ code: 'custom', path: ['password'], message: 'Use 12–128 characters.' })
    } else {
      if (!value.identifier?.trim()) issue.addIssue({ code: 'custom', path: ['identifier'], message: 'Enter your username or email.' })
      if (!value.password) issue.addIssue({ code: 'custom', path: ['password'], message: 'Enter your password.' })
    }
  })
  const { register, handleSubmit, formState: { errors } } = useForm<FormFields>({ resolver: zodResolver(schema), defaultValues: { username: '', email: '', identifier: '', password: '' } })
  const submit = async (value: FormFields) => {
    setBusy(true)
    setMessage('')
    try {
      if (mode === 'register') {
        await authApi.register(value.username || '', value.email || '', value.password)
        navigate('/login', { state: { notice: 'Account created. Sign in with your new username or email.' } })
      } else {
        await login(value.identifier || '', value.password)
        navigate('/dashboard')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const notice = mode === 'login' && location.state && typeof location.state.notice === 'string' ? location.state.notice : ''
  return <div className="auth-layout">
    <div className="auth-image"><img src="/media/login.avif" alt="Farm landscape"/><div><span className="eyebrow">BROFARMAI ACCOUNTS</span><h2>Your farm tools, in one secure place.</h2><p>Your account is stored locally in this BroFarmAi installation.</p></div></div>
    <div className="auth-card"><span className="auth-icon"><LockKeyhole size={22}/></span><span className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</span><h1>{mode === 'login' ? 'Sign in to BroFarmAi' : 'Create your account'}</h1><p>{mode === 'login' ? 'Use your username or email to continue.' : 'Choose a username for your new account.'}</p>
      {notice && <div className="success-message" role="status">{notice}</div>}
      <form onSubmit={handleSubmit(submit)} noValidate>
        {mode === 'register' ? <><label htmlFor="username">Username</label><input id="username" autoComplete="username" {...register('username')}/>{errors.username && <small className="field-error">{errors.username.message}</small>}<label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" {...register('email')}/>{errors.email && <small className="field-error">{errors.email.message}</small>}</> : <><label htmlFor="identifier">Username or email</label><input id="identifier" autoComplete="username" {...register('identifier')}/>{errors.identifier && <small className="field-error">{errors.identifier.message}</small>}</>}
        <label htmlFor="password">Password</label><div className="password-field"><input id="password" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} {...register('password')}/><button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>{errors.password && <small className="field-error">{errors.password.message}</small>}
        {message && <div className="form-message" role="alert">{message}</div>}
        <Button type="submit" disabled={busy} className="submit-button">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={16}/></Button>
      </form><p className="auth-switch">{mode === 'login' ? 'New to BroFarmAi?' : 'Already have an account?'} <Link to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create an account' : 'Sign in'}</Link></p>
    </div>
  </div>
}
