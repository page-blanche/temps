import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { todayISO, fmtDate, fmtHours, fmtTime, duration } from './helpers.js'

const ICONS = { type1: '🧸', type2: '🧹' }

export default function SaisieView({ profile, settings, names, refresh, bump }) {
  const [date, setDate] = useState(todayISO())
  const [type, setType] = useState('type1')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [toValidate, setToValidate] = useState([])
  const [recent, setRecent] = useState([])
  const [editingId, setEditingId] = useState(null)

  const isParent = profile.role === 'parent'

  const dur = duration(start, end)
  const labels = { type1: settings.label_type1, type2: settings.label_type2 }

  useEffect(() => {
    let on = true
    async function load() {
      const { data: pending } = await supabase
        .from('time_entries')
        .select('*')
        .eq('status', 'pending')
        .eq('month_closed', false)
        .neq('entered_role', profile.role)
        .order('work_date', { ascending: true })
      const { data: mine } = await supabase
        .from('time_entries')
        .select('*')
        .eq('month_closed', false)
        .order('work_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(8)
      if (on) {
        setToValidate(pending || [])
        setRecent(mine || [])
      }
    }
    load()
    return () => { on = false }
  }, [refresh, profile.role])

  async function submit(e) {
    e.preventDefault()
    if (!dur) return
    setBusy(true)
    setMsg('')
    let error
    if (editingId) {
      ;({ error } = await supabase
        .from('time_entries')
        .update({
          work_date: date,
          hour_type: type,
          start_time: start,
          end_time: end,
          hours: dur,
        })
        .eq('id', editingId))
    } else {
      ;({ error } = await supabase.from('time_entries').insert({
        work_date: date,
        hour_type: type,
        start_time: start,
        end_time: end,
        hours: dur,
        entered_by: profile.id,
        entered_role: profile.role,
      }))
    }
    setBusy(false)
    if (error) {
      setMsg('Erreur lors de l’enregistrement.')
    } else {
      setStart('')
      setEnd('')
      setEditingId(null)
      setMsg('ok')
      setTimeout(() => setMsg(''), 2500)
      bump()
    }
  }

  function startEdit(entry) {
    setEditingId(entry.id)
    setDate(entry.work_date)
    setType(entry.hour_type)
    setStart(entry.start_time.slice(0, 5))
    setEnd(entry.end_time.slice(0, 5))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setStart('')
    setEnd('')
    setDate(todayISO())
  }

  // qui peut modifier/supprimer cette saisie ?
  function canManage(entry) {
    return isParent || (entry.entered_by === profile.id && entry.status === 'pending')
  }

  async function validate(entry) {
    await supabase
      .from('time_entries')
      .update({
        status: 'validated',
        validated_by: profile.id,
        validated_at: new Date().toISOString(),
      })
      .eq('id', entry.id)
    bump()
  }

  async function remove(entry) {
    if (!confirm('Supprimer cette saisie ?')) return
    await supabase.from('time_entries').delete().eq('id', entry.id)
    bump()
  }

  return (
    <div className="view">
      <form className="card" onSubmit={submit}>
        <h2>{editingId ? '✎ Modifier la saisie' : 'Nouvelle saisie'}</h2>
        <div className="chips">
          {['type1', 'type2'].map((t) => (
            <button
              key={t}
              type="button"
              className={`chip ${type === t ? 'active' : ''}`}
              onClick={() => setType(t)}
            >
              {ICONS[t]} {labels[t]}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="lbl">Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <div className="row2">
          <label className="field">
            <span className="lbl">Début</span>
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label className="field">
            <span className="lbl">Fin</span>
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </label>
        </div>
        {start && end && (
          <div className="duration-preview">
            {dur ? <>Durée : <b>{fmtHours(dur)}</b></> : 'L’heure de fin doit être après le début'}
          </div>
        )}
        {msg === 'ok' && <div className="ok-msg" style={{ marginBottom: 12 }}>Saisie enregistrée ✓</div>}
        {msg && msg !== 'ok' && <div className="error-msg" style={{ marginBottom: 12 }}>{msg}</div>}
        <button className="btn btn-primary" disabled={busy || !dur}>
          {editingId ? 'Enregistrer la modification' : 'Enregistrer'}
        </button>
        {editingId && (
          <>
            <div style={{ height: 10 }} />
            <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
              Annuler la modification
            </button>
          </>
        )}
      </form>

      {toValidate.length > 0 && (
        <>
          <div className="section-title">À valider ({toValidate.length})</div>
          <div className="card">
            {toValidate.map((e) => (
              <div className="entry" key={e.id}>
                <div className={`entry-icon ${e.hour_type === 'type1' ? 't1' : 't2'}`}>
                  {ICONS[e.hour_type]}
                </div>
                <div className="entry-main">
                  <div className="entry-title">
                    {fmtDate(e.work_date)} · {labels[e.hour_type]}
                  </div>
                  <div className="entry-sub">
                    {fmtTime(e.start_time)} – {fmtTime(e.end_time)} · par {names[e.entered_by] || '…'}
                  </div>
                </div>
                <div className="entry-hours">{fmtHours(e.hours)}</div>
                <button className="btn btn-green btn-small" onClick={() => validate(e)}>
                  Valider
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-title">Dernières saisies</div>
      <div className="card">
        {recent.length === 0 && <div className="empty">Aucune saisie pour l’instant</div>}
        {recent.map((e) => (
          <div className="entry" key={e.id}>
            <div className={`entry-icon ${e.hour_type === 'type1' ? 't1' : 't2'}`}>
              {ICONS[e.hour_type]}
            </div>
            <div className="entry-main">
              <div className="entry-title">
                {fmtDate(e.work_date)} · {labels[e.hour_type]}
              </div>
              <div className="entry-sub">
                {fmtTime(e.start_time)} – {fmtTime(e.end_time)} · par {names[e.entered_by] || '…'}
              </div>
              <span className={`badge ${e.status === 'validated' ? 'validated' : 'pending'}`}>
                {e.status === 'validated' ? 'Validé ✓' : 'En attente'}
              </span>
            </div>
            <div className="entry-hours">{fmtHours(e.hours)}</div>
            {canManage(e) && (
              <>
                <button className="link-danger" onClick={() => startEdit(e)} title="Modifier">
                  ✎
                </button>
                <button className="link-danger" onClick={() => remove(e)} title="Supprimer">
                  ✕
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
