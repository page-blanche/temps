import { useEffect, useState } from 'react'
import { supabase, isConfigured } from './supabase.js'
import Login from './Login.jsx'
import SaisieView from './SaisieView.jsx'
import MoisView from './MoisView.jsx'
import RecapView from './RecapView.jsx'
import ReglagesView from './ReglagesView.jsx'

const TABS = [
  { id: 'saisie', label: 'Saisie', ico: '✏️' },
  { id: 'mois', label: 'Mois', ico: '📅' },
  { id: 'recap', label: 'Récap', ico: '📊' },
]

export default function App() {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [profile, setProfile] = useState(null)
  const [settings, setSettings] = useState(null)
  const [names, setNames] = useState({})
  const [tab, setTab] = useState('saisie')
  const [showSettings, setShowSettings] = useState(false)
  const [refresh, setRefresh] = useState(0)

  const bump = () => setRefresh((n) => n + 1)

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) {
      setProfile(null)
      return
    }
    let on = true
    async function load() {
      const [{ data: p }, { data: s }, { data: all }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle(),
        supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('profiles').select('id, display_name'),
      ])
      if (on) {
        setProfile(p || false)
        setSettings(s)
        setNames(Object.fromEntries((all || []).map((x) => [x.id, x.display_name])))
      }
    }
    load()
    return () => { on = false }
  }, [session, refresh])

  if (!isConfigured) {
    return (
      <div className="login-wrap">
        <div className="login-logo">
          <div className="emoji">🔧</div>
          <h1>Configuration requise</h1>
          <p>Renseignez l'URL et la clé Supabase dans <code>src/config.js</code>.</p>
        </div>
      </div>
    )
  }

  if (!authReady) return <div className="loading">Chargement…</div>
  if (!session) return <Login />
  if (profile === null || !settings) return <div className="loading">Chargement…</div>

  if (profile === false) {
    return (
      <div className="login-wrap">
        <div className="login-logo">
          <div className="emoji">🙈</div>
          <h1>Compte non configuré</h1>
          <p>Ce compte n'a pas encore de rôle (parent ou nounou).</p>
        </div>
        <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>
          Se déconnecter
        </button>
      </div>
    )
  }

  const isParent = profile.role === 'parent'

  return (
    <>
      <header className="app-header">
        <h1>
          {showSettings ? 'Réglages' : `Bonjour ${profile.display_name} 👋`}
        </h1>
        <div className="header-btns">
          {isParent && (
            <button
              className="icon-btn"
              title="Réglages"
              onClick={() => setShowSettings(!showSettings)}
            >
              {showSettings ? '✕' : '⚙️'}
            </button>
          )}
          <button
            className="icon-btn"
            title="Se déconnecter"
            onClick={() => supabase.auth.signOut()}
          >
            ⏻
          </button>
        </div>
      </header>

      {showSettings ? (
        <ReglagesView
          key={refresh}
          settings={settings}
          bump={bump}
          onClose={() => setShowSettings(false)}
        />
      ) : (
        <>
          {tab === 'saisie' && (
            <SaisieView profile={profile} settings={settings} names={names} refresh={refresh} bump={bump} />
          )}
          {tab === 'mois' && (
            <MoisView profile={profile} settings={settings} refresh={refresh} bump={bump} />
          )}
          {tab === 'recap' && <RecapView refresh={refresh} />}

          <nav className="tabbar">
            <div className="tabbar-inner">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  className={`tab ${tab === t.id ? 'active' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  <span className="ico">{t.ico}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </nav>
        </>
      )}
    </>
  )
}
