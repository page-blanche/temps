import { useState } from 'react'
import { supabase } from './supabase.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setError('Email ou mot de passe incorrect.')
  }

  return (
    <div className="login-wrap">
      <div className="login-logo">
        <div className="emoji">⏰</div>
        <h1>Compteur d'heures</h1>
        <p>Connectez-vous pour continuer</p>
      </div>

      {error && <div className="error-msg">{error}</div>}

      <form onSubmit={submit} className="card">
        <label className="field">
          <span className="lbl">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label className="field">
          <span className="lbl">Mot de passe</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? '…' : 'Se connecter'}
        </button>
      </form>
    </div>
  )
}
