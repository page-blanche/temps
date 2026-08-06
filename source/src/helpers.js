// Petites fonctions utilitaires partagées

export const MOIS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

// 'YYYY-MM' pour une date donnée
export function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(key) {
  const [y, m] = key.split('-')
  return `${MOIS[parseInt(m, 10) - 1]} ${y}`
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return monthKey(d)
}

// bornes d'un mois pour les requêtes SQL (dates incluses)
export function monthRange(key) {
  const [y, m] = key.split('-').map(Number)
  const first = `${key}-01`
  const lastDay = new Date(y, m, 0).getDate()
  const last = `${key}-${String(lastDay).padStart(2, '0')}`
  return { first, last }
}

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 3.5 -> "3 h 30"
export function fmtHours(h) {
  const n = Number(h) || 0
  const totalMin = Math.round(n * 60)
  const hh = Math.floor(totalMin / 60)
  const mm = totalMin % 60
  return mm === 0 ? `${hh} h` : `${hh} h ${String(mm).padStart(2, '0')}`
}

export function fmtEur(n) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number(n) || 0)
}

// "2026-08-06" -> "jeu. 6 août"
export function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

// durée en heures décimales entre deux "HH:MM" (null si invalide)
export function duration(start, end) {
  if (!start || !end) return null
  const [h1, m1] = start.split(':').map(Number)
  const [h2, m2] = end.split(':').map(Number)
  const diff = h2 * 60 + m2 - (h1 * 60 + m1)
  if (diff <= 0) return null
  return Math.round((diff / 60) * 100) / 100
}

export function fmtTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':')
  return m === '00' ? `${parseInt(h, 10)}h` : `${parseInt(h, 10)}h${m}`
}
