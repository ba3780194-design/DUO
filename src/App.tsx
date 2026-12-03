import { useEffect, useRef, useState, FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js' 
import { supabase as sb } from './supabase'

type Couple = { id: string; name: string | null; met_on: string | null }
type Msg = { id: string; sender_id: string; body: string | null; read_at: string | null; created_at: string }
type Mood = { id: string; user_id: string; mood: number; note: string | null; day: string }
type Memory = { id: string; title: string; body: string | null; happened_on: string }
const EMOJI = ['😔', '😕', '😐', '🙂', '😍']

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <div className="center">…</div>
  return session ? <Private session={session} /> : <Auth />
}

function Auth() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg('')
    if (mode === 'reset') {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
      return setMsg(error ? error.message : 'Un lien de réinitialisation vient d’être envoyé.')
    }
    const { error, data } = mode === 'up'
      ? await sb.auth.signUp({ email, password: pw, options: { data: { display_name: name } } })
      : await sb.auth.signInWithPassword({ email, password: pw })
    if (error) setMsg(error.message)
    else if (mode === 'up' && !data.session) setMsg('Compte créé. Confirmez votre email pour vous connecter.')
  }
  return (
    <main className="auth">
      <h1 className="logo">DUO</h1>
      <p className="tag">Votre espace à deux, rien qu’à vous.</p>
      <form className="card" onSubmit={submit}>
        {mode === 'up' && <input placeholder="Pseudonyme" value={name} onChange={e => setName(e.target.value)} required />}
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        {mode !== 'reset' && <input type="password" minLength={8} placeholder="Mot de passe (8 caractères min.)" value={pw} onChange={e => setPw(e.target.value)} required />}
        <button className="btn">{mode === 'in' ? 'Se connecter' : mode === 'up' ? 'Créer mon compte' : 'Envoyer le lien'}</button>
        {msg && <p className="note">{msg}</p>}
        <div className="links">
          {mode !== 'in' && <a onClick={() => setMode('in')}>Connexion</a>}
          {mode !== 'up' && <a onClick={() => setMode('up')}>Inscription</a>}
          {mode === 'in' && <a onClick={() => setMode('reset')}>Mot de passe oublié</a>}
        </div>
      </form>
    </main>
  )
}

function Private({ session }: { session: Session }) {
  const uid = session.user.id
  const [couple, setCouple] = useState<Couple | null | undefined>(undefined)
  const [names, setNames] = useState<Record<string, string>>({})
  async function load() {
    const { data: m } = await sb.from('couple_members').select('couple_id').eq('user_id', uid).maybeSingle()
    if (!m) return setCouple(null)
    const { data: c } = await sb.from('couples').select('*').eq('id', m.couple_id).single()
    const { data: p } = await sb.from('profiles').select('id,display_name')
    setNames(Object.fromEntries((p ?? []).map(x => [x.id, x.display_name])))
    setCouple(c)
  }
  useEffect(() => { load() }, [])
  if (couple === undefined) return <div className="center">…</div>
  if (!couple) return <Setup onDone={load} />
  return <Shell couple={couple} uid={uid} names={names} onLeft={load} />
}

function Setup({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState(''); const [date, setDate] = useState(''); const [code, setCode] = useState('')
  const [created, setCreated] = useState(''); const [err, setErr] = useState('')
  async function create(e: FormEvent) {
    e.preventDefault(); setErr('')
    const { data, error } = await sb.rpc('create_couple', { p_name: name || null, p_met_on: date || null })
    if (error) setErr(error.message); else setCreated(data)
  }
  async function join(e: FormEvent) {
    e.preventDefault(); setErr('')
    const { error } = await sb.rpc('join_couple', { p_code: code })
    if (error) setErr(error.message); else onDone()
  }
  if (created) return (
    <main className="auth"><div className="card">
      <h2>Votre espace est prêt</h2>
      <p>Transmettez ce code à votre partenaire (valable 7 jours) :</p>
      <p className="code">{created}</p>
      <button className="btn" onClick={onDone}>Entrer dans DUO</button>
    </div></main>
  )
  return (
    <main className="auth">
      <h1 className="logo">DUO</h1>
      <form className="card" onSubmit={create}>
        <h2>Créer notre espace</h2>
        <input placeholder="Nom du couple (facultatif)" value={name} onChange={e => setName(e.target.value)} />
        <label className="note">Date de rencontre</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <button className="btn">Créer et obtenir un code</button>
      </form>
      <form className="card" onSubmit={join}>
        <h2>Rejoindre mon partenaire</h2>
        <input placeholder="Code d’invitation" value={code} onChange={e => setCode(e.target.value)} required />
        <button className="btn ghost">Rejoindre</button>
      </form>
      {err && <p className="note err">{err}</p>}
      <a className="note" onClick={() => sb.auth.signOut()}>Se déconnecter</a>
    </main>
  )
}

function Shell({ couple, uid, names, onLeft }: { couple: Couple; uid: string; names: Record<string, string>; onLeft: () => void }) {
  const [tab, setTab] = useState<'home' | 'chat' | 'mood' | 'story' | 'me'>('home')
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    const refresh = async () => {
      const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('type', 'message').is('read_at', null)
      setUnread(count ?? 0)
    }
    refresh()
    const ch = sb.channel('notif').on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, refresh).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [uid])
  const tabs = [['home', 'Accueil', '✦'], ['chat', 'Messages', '✉'], ['story', 'Histoire', '❖'], ['mood', 'Humeur', '☾'], ['me', 'Profil', '●']] as const
  return (
    <div className="shell">
      <div className="view">
        {tab === 'home' && <Home couple={couple} names={names} uid={uid} />}
        {tab === 'chat' && <Chat couple={couple} uid={uid} />}
        {tab === 'story' && <Story couple={couple} />}
        {tab === 'mood' && <Moods couple={couple} uid={uid} names={names} />}
        {tab === 'me' && <Me names={names} uid={uid} onLeft={onLeft} />}
      </div>
      <nav className="tabbar">
        {tabs.map(([k, l, i]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            <span>{i}{k === 'chat' && unread > 0 && <b className="dot">{unread}</b>}</span>{l}
          </button>
        ))}
      </nav>
    </div>
  )
}

function Home({ couple, names, uid }: { couple: Couple; names: Record<string, string>; uid: string }) {
  const ids = Object.keys(names)
  const me = names[uid]; const other = ids.filter(i => i !== uid).map(i => names[i])[0]
  const days = couple.met_on ? Math.floor((Date.now() - new Date(couple.met_on).getTime()) / 864e5) : null
  let next = ''
  if (couple.met_on) {
    const d = new Date(couple.met_on); const n = new Date(); d.setFullYear(n.getFullYear())
    if (d < new Date(n.toDateString())) d.setFullYear(n.getFullYear() + 1)
    next = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
  }
  return (
    <section>
      <div className="hero">
        <p className="names">{me} <i>&amp;</i> {other ?? 'en attente…'}</p>
        {days !== null && <><p className="big">{days}</p><p className="note">jours ensemble</p></>}
        {days === null && <p className="note">Ajoutez votre date de rencontre pour compter vos jours.</p>}
      </div>
      {!other && <div className="card"><p>Votre partenaire n’a pas encore rejoint l’espace. Partagez-lui votre code d’invitation.</p></div>}
      {next && <div className="card"><p className="note">Prochain anniversaire</p><p>{next}</p></div>}
    </section>
  )
}

function Chat({ couple, uid }: { couple: Couple; uid: string }) {
  const [list, setList] = useState<Msg[]>([]); const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  async function load() {
    const { data } = await sb.from('messages').select('*').eq('couple_id', couple.id).order('created_at').limit(200)
    setList(data ?? [])
    await sb.from('messages').update({ read_at: new Date().toISOString() }).eq('couple_id', couple.id).neq('sender_id', uid).is('read_at', null)
    await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).eq('type', 'message').is('read_at', null)
  }
  useEffect(() => {
    load()
    const ch = sb.channel('msgs').on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `couple_id=eq.${couple.id}` }, load).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [list.length])
  async function send(e: FormEvent) {
    e.preventDefault(); const body = text.trim(); if (!body) return
    setText('')
    await sb.from('messages').insert({ couple_id: couple.id, sender_id: uid, body })
  }
  return (
    <section className="chat">
      <div className="msgs">
        {list.length === 0 && <p className="note">Écrivez votre premier message.</p>}
        {list.map(m => (
          <div key={m.id} className={'bubble ' + (m.sender_id === uid ? 'mine' : '')}>
            {m.body}
            <small>{new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{m.sender_id === uid && m.read_at ? ' · Lu' : ''}</small>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="compose" onSubmit={send}>
        <input value={text} onChange={e => setText(e.target.value)} placeholder="Votre message" />
        <button className="btn">Envoyer</button>
      </form>
    </section>
  )
}

function Story({ couple }: { couple: Couple }) {
  const [items, setItems] = useState<Memory[]>([])
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const load = async () => {
    const { data } = await sb.from('memories').select('id,title,body,happened_on').eq('couple_id', couple.id).order('happened_on', { ascending: false })
    setItems(data ?? [])
  }
  useEffect(() => { load() }, [])
  async function add(e: FormEvent) {
    e.preventDefault()
    await sb.from('memories').insert({ couple_id: couple.id, title, body: body || null, happened_on: date })
    setTitle(''); setBody(''); load()
  }
  return (
    <section>
      <h2>Notre histoire</h2>
      <form className="card" onSubmit={add}>
        <input placeholder="Titre du souvenir" value={title} onChange={e => setTitle(e.target.value)} required />
        <textarea placeholder="Racontez…" value={body} onChange={e => setBody(e.target.value)} />
        <input type="date" value={date} onChange={e => setDate(e.target.value)} required />
        <button className="btn">Ajouter</button>
      </form>
      <ol className="timeline">
        {items.map(m => (
          <li key={m.id}><time>{new Date(m.happened_on).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</time><h3>{m.title}</h3>{m.body && <p>{m.body}</p>}</li>
        ))}
      </ol>
    </section>
  )
}

function Moods({ couple, uid, names }: { couple: Couple; uid: string; names: Record<string, string> }) {
  const [rows, setRows] = useState<Mood[]>([])
  const load = async () => {
    const { data } = await sb.from('daily_moods').select('*').eq('couple_id', couple.id).order('day', { ascending: false }).limit(60)
    setRows(data ?? [])
  }
  useEffect(() => {
    load()
    const ch = sb.channel('moods').on('postgres_changes', { event: '*', schema: 'public', table: 'daily_moods', filter: `couple_id=eq.${couple.id}` }, load).subscribe()
    return () => { sb.removeChannel(ch) }
  }, [])
  async function pick(mood: number) {
    await sb.from('daily_moods').upsert({ couple_id: couple.id, user_id: uid, mood, day: new Date().toISOString().slice(0, 10) }, { onConflict: 'user_id,day' })
    load()
  }
  const today = new Date().toISOString().slice(0, 10)
  const mine = rows.find(r => r.user_id === uid && r.day === today)
  return (
    <section>
      <h2>Notre humeur</h2>
      <div className="card"><p>Comment vous sentez-vous aujourd’hui ?</p>
        <div className="moods">{EMOJI.map((e, i) => <button key={i} className={mine?.mood === i + 1 ? 'on' : ''} onClick={() => pick(i + 1)} aria-label={`Humeur ${i + 1} sur 5`}>{e}</button>)}</div>
      </div>
      <ul className="hist">{rows.map(r => <li key={r.id}><span>{EMOJI[r.mood - 1]}</span><b>{names[r.user_id]}</b><time>{new Date(r.day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</time></li>)}</ul>
    </section>
  )
}

function Me({ names, uid, onLeft }: { names: Record<string, string>; uid: string; onLeft: () => void }) {
  const [name, setName] = useState(names[uid] ?? ''); const [ok, setOk] = useState('')
  async function save(e: FormEvent) {
    e.preventDefault()
    const { error } = await sb.from('profiles').update({ display_name: name }).eq('id', uid)
    setOk(error ? error.message : 'Enregistré.')
  }
  async function leave() {
    if (!confirm('Quitter le couple ? Si vous êtes le dernier membre, tout l’espace (messages, souvenirs) sera supprimé définitivement.')) return
    const { error } = await sb.rpc('leave_couple'); if (error) alert(error.message); else onLeft()
  }
  return (
    <section>
      <h2>Profil</h2>
      <form className="card" onSubmit={save}>
        <input value={name} onChange={e => setName(e.target.value)} required maxLength={40} />
        <button className="btn">Enregistrer</button>{ok && <p className="note">{ok}</p>}
      </form>
      <button className="btn ghost" onClick={() => sb.auth.signOut()}>Se déconnecter</button>
      <button className="btn danger" onClick={leave}>Quitter le couple</button>
    </section>
  )
}
