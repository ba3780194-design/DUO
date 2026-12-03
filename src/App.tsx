
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase as sb } from './supabase'

type Space = {
  id: string
  name: string
  invite_code?: string
  created_at: string
}
type Msg = {
  id: string
  sender_id: string
  content: string
  created_at: string
}
type Memory = {
  id: string
  title: string
  description: string | null
  memory_date: string
}
type Mood = {
  id: string
  user_id: string
  mood: string
  note: string | null
  created_at: string
}

const EMOJI = ['😔', '😕', '😐', '🙂', '😍']

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return <div className="center">Chargement de DUO…</div>
  return session ? <Private session={session} /> : <Auth />
}

function Auth() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg('')
    setBusy(true)

    try {
      if (mode === 'reset') {
        const { error } = await sb.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin
        })
        setMsg(error ? error.message : 'Lien de réinitialisation envoyé.')
        return
      }

      const { error, data } = mode === 'up'
        ? await sb.auth.signUp({
            email,
            password: pw,
            options: { data: { display_name: name } }
          })
        : await sb.auth.signInWithPassword({ email, password: pw })

      if (error) setMsg(error.message)
      else if (mode === 'up' && !data.session) {
        setMsg('Compte créé ! Confirme ton adresse email pour te connecter.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <h1 className="logo">DUO</h1>
      <p className="tag">Deux personnes. Une histoire. Un univers.</p>

      <form className="card" onSubmit={submit}>
        {mode === 'up' && (
          <input
            placeholder="Ton pseudonyme"
            value={name}
            onChange={e => setName(e.target.value)}
            required
          />
        )}

        <input
          type="email"
          placeholder="Adresse email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />

        {mode !== 'reset' && (
          <input
            type="password"
            minLength={8}
            placeholder="Mot de passe (8 caractères minimum)"
            value={pw}
            onChange={e => setPw(e.target.value)}
            required
          />
        )}

        <button className="btn" disabled={busy}>
          {busy ? 'Patiente…' : mode === 'in' ? 'Se connecter' : mode === 'up' ? 'Créer mon compte' : 'Envoyer le lien'}
        </button>

        {msg && <p className="note">{msg}</p>}

        <div className="links">
          {mode !== 'in' && <a onClick={() => { setMode('in'); setMsg('') }}>Connexion</a>}
          {mode !== 'up' && <a onClick={() => { setMode('up'); setMsg('') }}>Inscription</a>}
          {mode === 'in' && <a onClick={() => { setMode('reset'); setMsg('') }}>Mot de passe oublié</a>}
        </div>
      </form>
    </main>
  )
}

function Private({ session }: { session: Session }) {
  const uid = session.user.id
  const [space, setSpace] = useState<Space | null | undefined>(undefined)
  const [error, setError] = useState('')

  async function load() {
    setError('')

    const { data: member, error: memberError } = await sb
      .from('duo_members')
      .select('space_id')
      .eq('user_id', uid)
      .maybeSingle()

    if (memberError) {
      setError(memberError.message)
      setSpace(null)
      return
    }

    if (!member) {
      setSpace(null)
      return
    }

    const { data, error: spaceError } = await sb
      .from('duo_spaces')
      .select('id,name,created_at')
      .eq('id', member.space_id)
      .single()

    if (spaceError) {
      setError(spaceError.message)
      setSpace(null)
      return
    }

    setSpace(data)
  }

  useEffect(() => { load() }, [uid])

  if (space === undefined) return <div className="center">Chargement de ton espace…</div>
  if (!space) return <Setup onDone={load} error={error} />

  return <Shell space={space} uid={uid} />
}

function Setup({ onDone, error: initialError }: { onDone: () => void; error: string }) {
  const [name, setName] = useState('Notre univers')
  const [code, setCode] = useState('')
  const [created, setCreated] = useState('')
  const [err, setErr] = useState(initialError)
  const [busy, setBusy] = useState(false)

  async function create(e: FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)

    try {
      const { data, error } = await sb.rpc('duo_create_space', {
        p_name: name
      })

      if (error) {
        setErr(error.message)
        return
      }

      const result = data as { invite_code?: string } | null
      if (!result?.invite_code) {
        setErr('Espace créé, mais le code invitation est introuvable.')
        return
      }

      setCreated(result.invite_code)
    } finally {
      setBusy(false)
    }
  }

  async function join(e: FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)

    try {
      const { error } = await sb.rpc('duo_join_space', {
        p_invite_code: code.trim()
      })

      if (error) {
        setErr(error.message)
        return
      }

      onDone()
    } finally {
      setBusy(false)
    }
  }

  if (created) {
    return (
      <main className="auth">
        <h1 className="logo">DUO</h1>
        <div className="card">
          <h2>Votre univers est prêt ❤️</h2>
          <p>Partage ce code avec ton partenaire :</p>
          <p className="code">{created}</p>
          <button className="btn" onClick={onDone}>Entrer dans DUO</button>
        </div>
      </main>
    )
  }

  return (
    <main className="auth">
      <h1 className="logo">DUO</h1>
      <p className="tag">Votre histoire commence ici.</p>

      <form className="card" onSubmit={create}>
        <h2>Créer notre univers</h2>
        <input
          placeholder="Nom de votre espace"
          value={name}
          onChange={e => setName(e.target.value)}
          required
        />
        <button className="btn" disabled={busy}>
          Créer mon espace
        </button>
      </form>

      <form className="card" onSubmit={join}>
        <h2>Rejoindre mon partenaire</h2>
        <input
          placeholder="Code d'invitation"
          value={code}
          onChange={e => setCode(e.target.value)}
          required
        />
        <button className="btn ghost" disabled={busy}>
          Rejoindre
        </button>
      </form>

      {err && <p className="note err">{err}</p>}
      <a className="note" onClick={() => sb.auth.signOut()}>Se déconnecter</a>
    </main>
  )
}

function Shell({ space, uid }: { space: Space; uid: string }) {
  const [tab, setTab] = useState<'home' | 'chat' | 'story' | 'mood' | 'me'>('home')

  const tabs = [
    ['home', 'Accueil', '✦'],
    ['chat', 'Messages', '✉'],
    ['story', 'Histoire', '❖'],
    ['mood', 'Humeur', '☾'],
    ['me', 'Profil', '●']
  ] as const

  return (
    <div className="shell">
      <div className="view">
        {tab === 'home' && <Home space={space} />}
        {tab === 'chat' && <Chat space={space} uid={uid} />}
        {tab === 'story' && <Story space={space} uid={uid} />}
        {tab === 'mood' && <Moods space={space} uid={uid} />}
        {tab === 'me' && <Me />}
      </div>

      <nav className="tabbar">
        {tabs.map(([key, label, symbol]) => (
          <button
            key={key}
            className={tab === key ? 'on' : ''}
            onClick={() => setTab(key)}
          >
            <span>{symbol}</span>
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}

function Home({ space }: { space: Space }) {
  return (
    <section>
      <div className="hero">
        <p className="names">Bienvenue dans</p>
        <h1 className="logo">{space.name}</h1>
        <p className="note">Deux personnes. Une histoire. Un univers.</p>
        <p className="big">♥</p>
        <p className="note">Votre espace privé à deux.</p>
      </div>

      <div className="card">
        <h2>Votre univers commence ici</h2>
        <p>Échangez des messages, gardez vos souvenirs et partagez vos humeurs.</p>
      </div>
    </section>
  )
}

function Chat({ space, uid }: { space: Space; uid: string }) {
  const [list, setList] = useState<Msg[]>([])
  const [message, setMessage] = useState('')
  const [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null)

  async function load() {
    const { data, error } = await sb
      .from('duo_messages')
      .select('id,sender_id,content,created_at')
      .eq('space_id', space.id)
      .order('created_at')
      .limit(200)

    if (error) setErr(error.message)
    else setList(data ?? [])
  }

  useEffect(() => {
    load()
    const channel = sb.channel(`duo-messages-${space.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'duo_messages',
        filter: `space_id=eq.${space.id}`
      }, load)
      .subscribe()

    return () => { sb.removeChannel(channel) }
  }, [space.id])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [list.length])

  async function send(e: FormEvent) {
    e.preventDefault()
    const content = message.trim()
    if (!content) return

    setErr('')
    const { error } = await sb.from('duo_messages').insert({
      space_id: space.id,
      sender_id: uid,
      content
    })

    if (error) {
      setErr(error.message)
      return
    }

    setMessage('')
    load()
  }

  return (
    <section className="chat">
      <h2>Nos messages</h2>
      <div className="msgs">
        {list.length === 0 && <p className="note">Écrivez votre premier message ❤️</p>}

        {list.map(item => (
          <div key={item.id} className={'bubble ' + (item.sender_id === uid ? 'mine' : '')}>
            {item.content}
            <small>
              {new Date(item.created_at).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </small>
          </div>
        ))}
        <div ref={end} />
      </div>

      {err && <p className="note err">{err}</p>}

      <form className="compose" onSubmit={send}>
        <input
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Écris un message…"
          maxLength={5000}
        />
        <button className="btn">Envoyer</button>
      </form>
    </section>
  )
}

function Story({ space, uid }: { space: Space; uid: string }) {
  const [items, setItems] = useState<Memory[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [err, setErr] = useState('')

  async function load() {
    const { data, error } = await sb
      .from('duo_memories')
      .select('id,title,description,memory_date')
      .eq('space_id', space.id)
      .order('memory_date', { ascending: false })

    if (error) setErr(error.message)
    else setItems(data ?? [])
  }

  useEffect(() => { load() }, [space.id])

  async function add(e: FormEvent) {
    e.preventDefault()
    setErr('')

    const { error } = await sb.from('duo_memories').insert({
      space_id: space.id,
      created_by: uid,
      title,
      description: body || null,
      memory_date: date
    })

    if (error) {
      setErr(error.message)
      return
    }

    setTitle('')
    setBody('')
    load()
  }

  return (
    <section>
      <h2>Notre histoire</h2>

      <form className="card" onSubmit={add}>
        <input
          placeholder="Titre du souvenir"
          value={title}
          onChange={e => setTitle(e.target.value)}
          required
        />
        <textarea
          placeholder="Racontez ce beau moment…"
          value={body}
          onChange={e => setBody(e.target.value)}
        />
        <input type="date" value={date} onChange={e => setDate(e.target.value)} required />
        <button className="btn">Ajouter ce souvenir</button>
      </form>

      {err && <p className="note err">{err}</p>}

      <ol className="timeline">
        {items.map(item => (
          <li key={item.id}>
            <time>{new Date(item.memory_date).toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            })}</time>
            <h3>{item.title}</h3>
            {item.description && <p>{item.description}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

function Moods({ space, uid }: { space: Space; uid: string }) {
  const [rows, setRows] = useState<Mood[]>([])
  const [err, setErr] = useState('')

  async function load() {
    const { data, error } = await sb
      .from('duo_moods')
      .select('id,user_id,mood,note,created_at')
      .eq('space_id', space.id)
      .order('created_at', { ascending: false })
      .limit(60)

    if (error) setErr(error.message)
    else setRows(data ?? [])
  }

  useEffect(() => {
    load()
    const channel = sb.channel(`duo-moods-${space.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'duo_moods',
        filter: `space_id=eq.${space.id}`
      }, load)
      .subscribe()

    return () => { sb.removeChannel(channel) }
  }, [space.id])

  async function pick(mood: string) {
    setErr('')
    const { error } = await sb.from('duo_moods').insert({
      space_id: space.id,
      user_id: uid,
      mood
    })

    if (error) setErr(error.message)
    else load()
  }

  return (
    <section>
      <h2>Notre humeur</h2>

      <div className="card">
        <p>Comment te sens-tu aujourd'hui ?</p>
        <div className="moods">
          {EMOJI.map(emoji => (
            <button
              key={emoji}
              onClick={() => pick(emoji)}
              aria-label={`Choisir ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {err && <p className="note err">{err}</p>}

      <ul className="hist">
        {rows.map(row => (
          <li key={row.id}>
            <span>{row.mood}</span>
            <b>{row.user_id === uid ? 'Moi' : 'Mon partenaire'}</b>
            <time>{new Date(row.created_at).toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'short'
            })}</time>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Me() {
  return (
    <section>
      <h2>Mon profil</h2>
      <div className="card">
        <p>Ton compte DUO est actif.</p>
        <p className="note">Ton espace privé est accessible uniquement à ses membres.</p>
      </div>
      <button className="btn ghost" onClick={() => sb.auth.signOut()}>
        Se déconnecter
      </button>
    </section>
  )
}
