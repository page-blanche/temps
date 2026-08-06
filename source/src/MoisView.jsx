import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import {
  monthKey, monthLabel, shiftMonth, monthRange,
  fmtHours, fmtEur,
} from './helpers.js'

export default function MoisView({ profile, settings, refresh, bump }) {
  const [month, setMonth] = useState(monthKey())
  const [entries, setEntries] = useState([])
  const [closed, setClosed] = useState(null)
  const [virement, setVirement] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const isParent = profile.role === 'parent'

  useEffect(() => {
    let on = true
    async function load() {
      setLoading(true)
      const { first, last } = monthRange(month)
      const [{ data: rows }, { data: cm }] = await Promise.all([
        supabase
          .from('time_entries')
          .select('*')
          .gte('work_date', first)
          .lte('work_date', last),
        supabase.from('closed_months').select('*').eq('month', month).maybeSingle(),
      ])
      if (on) {
        setEntries(rows || [])
        setClosed(cm || null)
        setLoading(false)
      }
    }
    load()
    return () => { on = false }
  }, [month, refresh])

  const h1 = entries.filter((e) => e.hour_type === 'type1').reduce((s, e) => s + Number(e.hours), 0)
  const h2 = entries.filter((e) => e.hour_type === 'type2').reduce((s, e) => s + Number(e.hours), 0)
  const pending = entries.filter((e) => e.status === 'pending').length
  const total = h1 * Number(settings.rate_type1) + h2 * Number(settings.rate_type2)

  const virDefault = Math.min(Number(settings.default_virement), total)
  const vir = virement === '' ? virDefault : Math.min(Math.max(Number(virement) || 0, 0), total)
  const cash = Math.max(total - vir, 0)

  async function closeMonth() {
    if (!confirm(`Marquer ${monthLabel(month).toLowerCase()} comme payé ?\nCela clôture le mois définitivement.`)) return
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('close_month', {
      p_month: month,
      p_virement: vir,
    })
    setBusy(false)
    if (error) setError(error.message.includes('pending')
      ? 'Impossible : des saisies sont encore en attente de validation.'
      : 'Erreur lors de la clôture.')
    else bump()
  }

  return (
    <div className="view">
      <div className="month-nav">
        <button onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <h2>{monthLabel(month)}</h2>
        <button onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
      </div>

      {loading ? (
        <div className="loading">Chargement…</div>
      ) : closed ? (
        <>
          <div className="card">
            <div className="big-amount">
              <div className="num">{fmtEur(closed.total_amount)}</div>
              <div className="sub">{fmtHours(Number(closed.hours_type1) + Number(closed.hours_type2))} au total</div>
            </div>
          </div>
          <div className="card">
            <div className="stat-row">
              <span>🧸 {settings.label_type1}</span>
              <span className="val">{fmtHours(closed.hours_type1)}</span>
            </div>
            <div className="stat-row">
              <span>🧹 {settings.label_type2}</span>
              <span className="val">{fmtHours(closed.hours_type2)}</span>
            </div>
          </div>
          <div className="split">
            <div className="split-box virement">
              <div className="split-label">Virement</div>
              <div className="split-amount">{fmtEur(closed.virement)}</div>
            </div>
            <div className="split-box cash">
              <div className="split-label">Cash</div>
              <div className="split-amount">{fmtEur(closed.cash)}</div>
            </div>
          </div>
          <div className="paid-banner">✓ Mois payé et clôturé</div>
        </>
      ) : (
        <>
          <div className="card">
            <div className="big-amount">
              <div className="num">{fmtEur(total)}</div>
              <div className="sub">montant à payer</div>
            </div>
          </div>

          <div className="card">
            <div className="stat-row">
              <span>🧸 {settings.label_type1}</span>
              <span>
                <span className="muted">{fmtEur(settings.rate_type1)}/h · </span>
                <span className="val">{fmtHours(h1)}</span>
              </span>
            </div>
            <div className="stat-row">
              <span>🧹 {settings.label_type2}</span>
              <span>
                <span className="muted">{fmtEur(settings.rate_type2)}/h · </span>
                <span className="val">{fmtHours(h2)}</span>
              </span>
            </div>
            {pending > 0 && (
              <div className="stat-row">
                <span className="muted">⏳ En attente de validation</span>
                <span className="val">{pending}</span>
              </div>
            )}
          </div>

          <div className="split">
            <div className="split-box virement">
              <div className="split-label">Virement</div>
              {isParent ? (
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={total}
                  value={virement === '' ? virDefault : virement}
                  onChange={(e) => setVirement(e.target.value)}
                />
              ) : (
                <div className="split-amount">{fmtEur(vir)}</div>
              )}
            </div>
            <div className="split-box cash">
              <div className="split-label">Cash</div>
              <div className="split-amount">{fmtEur(cash)}</div>
            </div>
          </div>

          {error && <div className="error-msg">{error}</div>}

          {isParent && total > 0 && (
            <>
              <button className="btn btn-green" onClick={closeMonth} disabled={busy || pending > 0}>
                💶 Marquer comme payé
              </button>
              {pending > 0 && (
                <p className="hint">
                  Toutes les saisies doivent être validées avant de clôturer le mois.
                </p>
              )}
            </>
          )}
          {total === 0 && <div className="empty">Aucune heure saisie ce mois-ci</div>}
        </>
      )}
    </div>
  )
}
