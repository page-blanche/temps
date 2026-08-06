import { useState } from 'react'
import { supabase } from './supabase.js'

export default function ReglagesView({ settings, bump, onClose }) {
  const [form, setForm] = useState({
    label_type1: settings.label_type1,
    label_type2: settings.label_type2,
    rate_type1: settings.rate_type1,
    rate_type2: settings.rate_type2,
    default_virement: settings.default_virement,
  })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  function set(k, v) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    const { error } = await supabase
      .from('settings')
      .update({
        label_type1: form.label_type1.trim() || 'Garde',
        label_type2: form.label_type2.trim() || 'Ménage',
        rate_type1: Number(form.rate_type1) || 0,
        rate_type2: Number(form.rate_type2) || 0,
        default_virement: Number(form.default_virement) || 0,
      })
      .eq('id', 1)
    setBusy(false)
    if (error) {
      setMsg('err')
    } else {
      setMsg('ok')
      bump()
      setTimeout(onClose, 700)
    }
  }

  return (
    <div className="view">
      <form className="card" onSubmit={save}>
        <h2>🧸 Activité 1</h2>
        <div className="row2">
          <label className="field">
            <span className="lbl">Nom</span>
            <input value={form.label_type1} onChange={(e) => set('label_type1', e.target.value)} />
          </label>
          <label className="field">
            <span className="lbl">Taux (€/h)</span>
            <input
              type="number" inputMode="decimal" step="0.01" min="0"
              value={form.rate_type1}
              onChange={(e) => set('rate_type1', e.target.value)}
            />
          </label>
        </div>

        <h2>🧹 Activité 2</h2>
        <div className="row2">
          <label className="field">
            <span className="lbl">Nom</span>
            <input value={form.label_type2} onChange={(e) => set('label_type2', e.target.value)} />
          </label>
          <label className="field">
            <span className="lbl">Taux (€/h)</span>
            <input
              type="number" inputMode="decimal" step="0.01" min="0"
              value={form.rate_type2}
              onChange={(e) => set('rate_type2', e.target.value)}
            />
          </label>
        </div>

        <h2>💶 Paiement</h2>
        <label className="field">
          <span className="lbl">Virement par défaut (€ / mois)</span>
          <input
            type="number" inputMode="decimal" step="1" min="0"
            value={form.default_virement}
            onChange={(e) => set('default_virement', e.target.value)}
          />
        </label>

        {msg === 'ok' && <div className="ok-msg" style={{ marginBottom: 12 }}>Réglages enregistrés ✓</div>}
        {msg === 'err' && <div className="error-msg" style={{ marginBottom: 12 }}>Erreur lors de l'enregistrement.</div>}

        <button className="btn btn-primary" disabled={busy}>Enregistrer</button>
        <div style={{ height: 10 }} />
        <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
      </form>
    </div>
  )
}
