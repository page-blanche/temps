import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { MOIS, fmtEur, fmtHours } from './helpers.js'

export default function RecapView({ refresh }) {
  const [year, setYear] = useState(new Date().getFullYear())
  const [months, setMonths] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let on = true
    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from('closed_months')
        .select('*')
        .gte('month', `${year}-01`)
        .lte('month', `${year}-12`)
        .order('month', { ascending: true })
      if (on) {
        setMonths(data || [])
        setLoading(false)
      }
    }
    load()
    return () => { on = false }
  }, [year, refresh])

  const totVir = months.reduce((s, m) => s + Number(m.virement), 0)
  const totCash = months.reduce((s, m) => s + Number(m.cash), 0)
  const totHours = months.reduce(
    (s, m) => s + Number(m.hours_type1) + Number(m.hours_type2), 0)

  return (
    <div className="view">
      <div className="year-nav">
        <button onClick={() => setYear(year - 1)}>‹</button>
        <h2>{year}</h2>
        <button onClick={() => setYear(year + 1)}>›</button>
      </div>

      {loading ? (
        <div className="loading">Chargement…</div>
      ) : months.length === 0 ? (
        <div className="empty">Aucun mois clôturé en {year}</div>
      ) : (
        <>
          <div className="card">
            <div className="big-amount">
              <div className="num">{fmtEur(totVir + totCash)}</div>
              <div className="sub">{fmtHours(totHours)} sur l'année</div>
            </div>
            <div className="split" style={{ marginTop: 12 }}>
              <div className="split-box virement">
                <div className="split-label">Virement</div>
                <div className="split-amount">{fmtEur(totVir)}</div>
              </div>
              <div className="split-box cash">
                <div className="split-label">Cash</div>
                <div className="split-amount">{fmtEur(totCash)}</div>
              </div>
            </div>
          </div>

          <div className="card">
            {months.map((m) => (
              <div className="recap-month" key={m.month}>
                <div className="recap-name">
                  {MOIS[parseInt(m.month.split('-')[1], 10) - 1]}
                  <div className="recap-detail">
                    Virement {fmtEur(m.virement)} · Cash {fmtEur(m.cash)}
                  </div>
                </div>
                <div className="recap-total">{fmtEur(m.total_amount)}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
