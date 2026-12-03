import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase as sb } from './supabase'

type Space = { id: string; name: string; created_at: string }
type Msg = { id: string; sender_id: string; content: string; created_at: string }
type Memory = { id: string; title: string; description: string | null; memory_date: string }
type Mood = { id: string; user_id: string; mood: string; created_at: string }
type Game = {
  id: string; game_type: string; status: string; created_at: string
  questions: { prompt: string; options: string[] }[]
  my_answers: Record<string, string>
  my_finished_at: string | null
  partner_finished: boolean
  partner_answers?: Record<string, string>
  all_finished?: boolean
}
const EMOJI = ['😔', '😕', '😐', '🙂', '😍']
const GAME_BANK = [
  { type: 'knowledge', title: 'Qui connaît le mieux l’autre ?', subtitle: 'Testez votre complicité', icon: '🧠', questions: [
    { prompt: 'Quel serait son week-end idéal ?', options: ['À la maison', 'Une sortie improvisée', 'Un voyage', 'Avec des amis'] },
    { prompt: 'Quel cadeau lui ferait le plus plaisir ?', options: ['Une surprise', 'Un moment à deux', 'Quelque chose d’utile', 'Une expérience'] },
    { prompt: 'Que choisit-il/elle pour se détendre ?', options: ['Musique ou film', 'Dormir', 'Sortir', 'Lire ou créer'] },
    { prompt: 'Quelle qualité apprécie-t-il/elle le plus ?', options: ['L’honnêteté', 'L’humour', 'La tendresse', 'L’ambition'] },
    { prompt: 'Quel voyage lui ressemble le plus ?', options: ['Plage', 'Montagne', 'Grande ville', 'Nature et calme'] }
  ]},
  { type: 'preferences', title: 'Tu préfères… ?', subtitle: 'Des choix qui révèlent vos envies', icon: '💞', questions: [
    { prompt: 'Une soirée parfaite ?', options: ['Dîner aux chandelles', 'Film sous un plaid', 'Balade nocturne', 'Aventure surprise'] },
    { prompt: 'Un voyage à deux ?', options: ['Île paradisiaque', 'Grande capitale', 'Road trip', 'Cabane dans la nature'] },
    { prompt: 'Un dimanche ensemble ?', options: ['Brunch', 'Rester au lit', 'Découvrir un endroit', 'Cuisiner à deux'] },
    { prompt: 'Une surprise ?', options: ['Lettre écrite à la main', 'Petit cadeau', 'Rendez-vous secret', 'Album de souvenirs'] },
    { prompt: 'Un projet à réaliser ?', options: ['Voyager', 'Construire un chez-nous', 'Apprendre ensemble', 'Créer quelque chose'] }
  ]},
  { type: 'deep', title: 'Questions profondes', subtitle: 'Mieux se comprendre, sans se presser', icon: '🌙', questions: [
    { prompt: 'Qu’est-ce qui te fait te sentir vraiment aimé(e) ?', options: ['Les mots', 'Les gestes', 'Le temps partagé', 'Les petites attentions'] },
    { prompt: 'Quand tu traverses une période difficile, tu préfères…', options: ['En parler', 'Recevoir du réconfort', 'Avoir du temps seul(e)', 'Être aidé(e) concrètement'] },
    { prompt: 'Qu’aimerais-tu construire ensemble ?', options: ['Des souvenirs', 'Un foyer', 'Des projets', 'Une vie pleine de découvertes'] },
    { prompt: 'Qu’est-ce qui renforce le plus la confiance ?', options: ['La transparence', 'La constance', 'L’écoute', 'Le respect'] },
    { prompt: 'Quel moment aimerais-tu revivre ?', options: ['Notre première rencontre', 'Un fou rire', 'Un voyage', 'Un moment simple à deux'] }
  ]}
]

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <div className="center">Chargement de DUO…</div>
  return <><style>{STYLES}</style>{session ? <Private session={session} /> : <Auth />}</>
}

function Auth() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [name, setName] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(''); setBusy(true)
    try {
      if (mode === 'reset') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
        setMsg(error ? error.message : 'Lien de réinitialisation envoyé.'); return
      }
      const { error, data } = mode === 'up'
        ? await sb.auth.signUp({ email, password: pw, options: { data: { display_name: name } } })
        : await sb.auth.signInWithPassword({ email, password: pw })
      if (error) setMsg(error.message)
      else if (mode === 'up' && !data.session) setMsg('Compte créé ! Confirme ton adresse email pour te connecter.')
    } finally { setBusy(false) }
  }
  return <main className="auth"><div className="auth-brand"><span className="brand-mark">♡</span><h1>DUO</h1><p>Deux personnes. Une histoire. Un univers.</p></div>
    <form className="panel auth-panel" onSubmit={submit}>
      <h2>{mode === 'in' ? 'Heureux de te revoir' : mode === 'up' ? 'Créer ton compte' : 'Retrouver ton accès'}</h2>
      {mode === 'up' && <input placeholder="Ton pseudonyme" value={name} onChange={e => setName(e.target.value)} required />}
      <input type="email" placeholder="Adresse email" value={email} onChange={e => setEmail(e.target.value)} required />
      {mode !== 'reset' && <input type="password" minLength={8} placeholder="Mot de passe (8 caractères minimum)" value={pw} onChange={e => setPw(e.target.value)} required />}
      <button className="primary" disabled={busy}>{busy ? 'Patiente…' : mode === 'in' ? 'Se connecter' : mode === 'up' ? 'Créer mon compte' : 'Envoyer le lien'}</button>
      {msg && <p className="notice">{msg}</p>}
      <div className="auth-links">{mode !== 'in' && <a onClick={() => { setMode('in'); setMsg('') }}>Connexion</a>}{mode !== 'up' && <a onClick={() => { setMode('up'); setMsg('') }}>Inscription</a>}{mode === 'in' && <a onClick={() => { setMode('reset'); setMsg('') }}>Mot de passe oublié</a>}</div>
    </form>
  </main>
}

function Private({ session }: { session: Session }) {
  const uid = session.user.id
  const [space, setSpace] = useState<Space | null | undefined>(undefined); const [error, setError] = useState('')
  async function load() {
    setError('')
    const { data: member, error: me } = await sb.from('duo_members').select('space_id').eq('user_id', uid).maybeSingle()
    if (me) { setError(me.message); setSpace(null); return }
    if (!member) { setSpace(null); return }
    const { data, error: se } = await sb.from('duo_spaces').select('id,name,created_at').eq('id', member.space_id).single()
    if (se) { setError(se.message); setSpace(null); return }
    setSpace(data)
  }
  useEffect(() => { load() }, [uid])
  if (space === undefined) return <div className="center">Chargement de ton espace…</div>
  if (!space) return <Setup onDone={load} error={error} />
  return <Shell space={space} uid={uid} />
}

function Setup({ onDone, error: initialError }: { onDone: () => void; error: string }) {
  const [name, setName] = useState('Notre univers'); const [code, setCode] = useState('')
  const [created, setCreated] = useState(''); const [err, setErr] = useState(initialError); const [busy, setBusy] = useState(false)
  async function create(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const { data, error } = await sb.rpc('duo_create_space', { p_name: name })
      if (error) { setErr(error.message); return }
      const result = data as { invite_code?: string } | null
      if (!result?.invite_code) { setErr('Espace créé, mais le code invitation est introuvable.'); return }
      setCreated(result.invite_code)
    } finally { setBusy(false) }
  }
  async function join(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const { error } = await sb.rpc('duo_join_space', { p_invite_code: code.trim() })
      if (error) { setErr(error.message); return }; onDone()
    } finally { setBusy(false) }
  }
  return <main className="auth"><div className="auth-brand"><span className="brand-mark">♡</span><h1>DUO</h1><p>Votre histoire commence ici.</p></div>
    {created ? <div className="panel setup-panel"><h2>Votre univers est prêt ❤️</h2><p>Partage ce code avec ton partenaire :</p><div className="invite-code">{created}</div><button className="primary" onClick={onDone}>Entrer dans DUO</button></div> :
      <><form className="panel setup-panel" onSubmit={create}><h2>Créer notre univers</h2><input placeholder="Nom de votre espace" value={name} onChange={e => setName(e.target.value)} required /><button className="primary" disabled={busy}>Créer mon espace</button></form>
      <form className="panel setup-panel" onSubmit={join}><h2>Rejoindre mon partenaire</h2><input placeholder="Code d'invitation" value={code} onChange={e => setCode(e.target.value)} required /><button className="secondary" disabled={busy}>Rejoindre</button></form></>}
    {err && <p className="notice error">{err}</p>}<a className="muted-link" onClick={() => sb.auth.signOut()}>Se déconnecter</a>
  </main>
}

function Shell({ space, uid }: { space: Space; uid: string }) {
  const [tab, setTab] = useState('home')
  const tabs = [['home','Accueil','⌂'],['games','Jeux','✧'],['chat','Messages','✉'],['story','Souvenirs','▤'],['mood','Humeur','☾'],['me','Profil','○']]
  return <div className="app-shell"><header className="topbar"><div className="mini-brand"><span>♡</span> DUO</div><div className="space-label">{space.name}</div><div className="online-dot" title="Espace privé" /></header>
    <main className="main-view">
      {tab === 'home' && <Home space={space} onGames={() => setTab('games')} />}
      {tab === 'games' && <Games space={space} uid={uid} />}
      {tab === 'chat' && <Chat space={space} uid={uid} />}
      {tab === 'story' && <Story space={space} uid={uid} />}
      {tab === 'mood' && <Moods space={space} uid={uid} />}
      {tab === 'me' && <Me />}
    </main>
    <nav className="bottom-nav">{tabs.map(([key,label,icon]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><span>{icon}</span><small>{label}</small></button>)}</nav>
  </div>
}

function Home({ space, onGames }: { space: Space; onGames: () => void }) {
  const [count, setCount] = useState(0)
  useEffect(() => { sb.from('duo_members').select('user_id', { count: 'exact', head: true }).eq('space_id', space.id).then(({ count }) => setCount(count || 0)) }, [space.id])
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return <section className="page">
    <div className="welcome-row"><div><p className="eyebrow">{today}</p><h1>Votre petit monde,<br /><em>rien qu’à vous.</em></h1></div><div className="heart-orbit">♡</div></div>
    <div className="couple-hero"><div className="hero-glow" /><p className="eyebrow light">VOTRE ESPACE PRIVÉ</p><h2>{space.name}</h2><p>Deux chemins, une belle histoire à écrire.</p><div className="hero-bottom"><span>♡ {count}/2 membres</span><span>Votre bulle à deux</span></div></div>
    <div className="section-heading"><div><p className="eyebrow">À FAIRE ENSEMBLE</p><h2>Un moment pour nous</h2></div></div>
    <button className="feature-card game-feature" onClick={onGames}><span className="feature-icon">✧</span><span className="feature-copy"><b>Jouer à deux</b><small>Répondez chacun à votre rythme et comparez vos réponses</small></span><span className="feature-arrow">↗</span></button>
    <div className="quick-grid"><div className="quick-card"><span>✉</span><b>Un mot doux</b><small>Envoyez un message</small></div><div className="quick-card"><span>▤</span><b>Un souvenir</b><small>Gardez une trace</small></div></div>
    <p className="home-footnote">Les plus belles histoires se construisent dans les petits moments. ♡</p>
  </section>
}

function Games({ space, uid }: { space: Space; uid: string }) {
  const [games, setGames] = useState<Game[]>([]); const [selected, setSelected] = useState<Game | null>(null)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function load() {
    const { data, error } = await sb.rpc('duo_game_list', { p_space_id: space.id })
    if (error) setErr(error.message); else setGames((data || []) as Game[])
  }
  useEffect(() => { load() }, [space.id])
  async function start(type: string) {
    const template = GAME_BANK.find(g => g.type === type); if (!template) return
    setBusy(true); setErr('')
    try {
      const { data, error } = await sb.rpc('duo_game_create', { p_space_id: space.id, p_game_type: type, p_questions: template.questions })
      if (error) { setErr(error.message); return }
      await load()
      const id = typeof data === 'string' ? data : (data as any)?.id
      if (id) {
        const { data: detail, error: detailError } = await sb.rpc('duo_game_get', { p_session_id: id })
        if (detailError) setErr(detailError.message); else setSelected(detail as Game)
      }
    } finally { setBusy(false) }
  }
  async function openGame(id: string) {
    const { data, error } = await sb.rpc('duo_game_get', { p_session_id: id })
    if (error) setErr(error.message); else setSelected(data as Game)
  }
  if (selected) return <GamePlay game={selected} uid={uid} onBack={() => { setSelected(null); load() }} onRefresh={async () => openGame(selected.id)} />
  return <section className="page"><div className="page-heading"><p className="eyebrow">VOTRE COMPLICITÉ</p><h1>Les jeux <em>à deux.</em></h1><p>Pas besoin d’être connectés en même temps. Chacun joue quand il veut.</p></div>
    <div className="async-note"><span>◷</span><div><b>À votre rythme</b><small>Les réponses restent privées jusqu’à ce que vous ayez tous les deux terminé.</small></div></div>
    <div className="game-list">{GAME_BANK.map(g => <article className="game-card" key={g.type}><div className="game-icon">{g.icon}</div><div className="game-info"><h3>{g.title}</h3><p>{g.subtitle}</p><small>{g.questions.length} questions · chacun son tour</small></div><button className="round-action" disabled={busy} onClick={() => start(g.type)}>＋</button></article>)}</div>
    <div className="section-heading history-heading"><div><p className="eyebrow">VOS PARTIES</p><h2>Reprendre une partie</h2></div></div>
    {games.length === 0 ? <div className="empty-state"><span>♡</span><p>Votre première partie vous attend.</p></div> : games.map(g => <button className="past-game" key={g.id} onClick={() => openGame(g.id)}><span>✧</span><div><b>{GAME_BANK.find(x => x.type === g.game_type)?.title || 'Votre jeu'}</b><small>{g.all_finished ? 'Partie terminée · voir les résultats' : g.my_finished_at ? 'Tu as terminé · en attente du partenaire' : 'À continuer'}</small></div><strong>›</strong></button>)}
    {err && <p className="notice error">{err}</p>}
  </section>
}

function GamePlay({ game, uid, onBack, onRefresh }: { game: Game; uid: string; onBack: () => void; onRefresh: () => Promise<void> }) {
  const [answers, setAnswers] = useState<Record<string,string>>(game.my_answers || {})
  const [saving, setSaving] = useState(false); const [err, setErr] = useState('')
  const [finished, setFinished] = useState(!!game.my_finished_at)
  const questions = game.questions || []
  const template = GAME_BANK.find(g => g.type === game.game_type)
  async function choose(index: number, value: string) {
    if (finished) return
    setSaving(true); setErr('')
    const next = { ...answers, [String(index)]: value }; setAnswers(next)
    try {
      const { error } = await sb.rpc('duo_game_answer', { p_session_id: game.id, p_question_index: index, p_answer: value })
      if (error) { setErr(error.message); setAnswers(answers) }
    } finally { setSaving(false) }
  }
  async function finish() {
    if (Object.keys(answers).length !== questions.length) { setErr('Réponds à toutes les questions avant de terminer.'); return }
    setSaving(true)
    const { error } = await sb.rpc('duo_game_finish', { p_session_id: game.id })
    if (error) setErr(error.message); else { setFinished(true); await onRefresh() }
    setSaving(false)
  }
  const complete = game.all_finished
  const partnerDone = game.partner_finished
  return <section className="page"><button className="back-link" onClick={onBack}>← Tous les jeux</button><div className="page-heading"><p className="eyebrow">{template?.icon} JEU À DEUX</p><h1>{template?.title || 'Votre partie'}</h1><p>{complete ? 'Vous avez tous les deux terminé. Voici votre comparaison.' : partnerDone && !finished ? 'Ton partenaire a terminé ! À toi de jouer.' : finished ? 'Bien joué ! Tes réponses sont enregistrées.' : 'Prends ton temps, tes réponses sont privées.'}</p></div>
    <div className="progress-track"><div style={{ width: `${questions.length ? Object.keys(answers).length / questions.length * 100 : 0}%` }} /></div>
    <p className="progress-label">{Object.keys(answers).length} / {questions.length} réponses</p>
    {questions.map((q, i) => <article className="question-card" key={i}><p className="question-number">QUESTION {String(i + 1).padStart(2,'0')}</p><h3>{q.prompt}</h3><div className="answer-options">{q.options.map(option => <button key={option} disabled={finished || saving} className={(answers[String(i)] === option ? 'chosen ' : '') + 'answer-option'} onClick={() => choose(i, option)}>{option}{answers[String(i)] === option && <span>✓</span>}</button>)}</div>{complete && <div className="comparison"><small>Ta réponse</small><b>{answers[String(i)] || '—'}</b><small>Réponse du partenaire</small><b>{game.partner_answers?.[String(i)] || '—'}</b></div>}</article>)}
    {!finished && !complete && <button className="primary finish-button" disabled={saving || Object.keys(answers).length !== questions.length} onClick={finish}>{saving ? 'Enregistrement…' : 'Terminer ma partie ✓'}</button>}
    {finished && !complete && <div className="waiting-card"><span>♡</span><b>À ton partenaire de jouer maintenant</b><p>Tu recevras les résultats ici dès que sa partie sera terminée.</p><button className="secondary" onClick={onRefresh}>Actualiser</button></div>}
    {complete && <div className="result-card"><span>♡</span><h2>Vous avez joué tous les deux !</h2><p>Prenez le temps de découvrir vos ressemblances et vos différences.</p><button className="primary" onClick={onBack}>Retour aux jeux</button></div>}
    {err && <p className="notice error">{err}</p>}
  </section>
}

function Chat({ space, uid }: { space: Space; uid: string }) {
  const [list, setList] = useState<Msg[]>([]); const [message, setMessage] = useState(''); const [err, setErr] = useState(''); const end = useRef<HTMLDivElement>(null)
  async function load() { const { data, error } = await sb.from('duo_messages').select('id,sender_id,content,created_at').eq('space_id', space.id).order('created_at').limit(200); if (error) setErr(error.message); else setList(data ?? []) }
  useEffect(() => { load(); const ch = sb.channel(`duo-messages-${space.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'duo_messages', filter: `space_id=eq.${space.id}` }, load).subscribe(); return () => { sb.removeChannel(ch) } }, [space.id])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [list.length])
  async function send(e: FormEvent) { e.preventDefault(); const content = message.trim(); if (!content) return; setErr(''); const { error } = await sb.from('duo_messages').insert({ space_id: space.id, sender_id: uid, content }); if (error) setErr(error.message); else { setMessage(''); load() } }
  return <section className="page chat-page"><div className="page-heading"><p className="eyebrow">VOTRE PETIT ESPACE</p><h1>Les messages <em>privés.</em></h1></div><div className="msgs">{list.length === 0 && <p className="empty-state">Votre première conversation commence ici ♡</p>}{list.map(m => <div key={m.id} className={'bubble ' + (m.sender_id === uid ? 'mine' : '')}>{m.content}<small>{new Date(m.created_at).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}</small></div>)}<div ref={end}/></div>{err && <p className="notice error">{err}</p>}<form className="compose" onSubmit={send}><input value={message} onChange={e => setMessage(e.target.value)} placeholder="Écris un message doux…" maxLength={5000}/><button className="primary">↑</button></form></section>
}

function Story({ space, uid }: { space: Space; uid: string }) {
  const [items, setItems] = useState<Memory[]>([]); const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [date, setDate] = useState(new Date().toISOString().slice(0,10)); const [err, setErr] = useState('')
  async function load() { const { data, error } = await sb.from('duo_memories').select('id,title,description,memory_date').eq('space_id',space.id).order('memory_date',{ascending:false}); if (error) setErr(error.message); else setItems(data ?? []) }
  useEffect(() => { load() }, [space.id])
  async function add(e: FormEvent) { e.preventDefault(); setErr(''); const { error } = await sb.from('duo_memories').insert({ space_id:space.id, created_by:uid, title, description:body || null, memory_date:date }); if (error) setErr(error.message); else { setTitle(''); setBody(''); load() } }
  return <section className="page"><div className="page-heading"><p className="eyebrow">VOTRE ALBUM À DEUX</p><h1>Notre <em>histoire.</em></h1><p>Les petits instants méritent aussi leur place.</p></div><form className="panel memory-form" onSubmit={add}><h3>Ajouter un souvenir</h3><input placeholder="Le titre de ce moment" value={title} onChange={e=>setTitle(e.target.value)} required/><textarea placeholder="Racontez ce beau moment…" value={body} onChange={e=>setBody(e.target.value)}/><input type="date" value={date} onChange={e=>setDate(e.target.value)} required/><button className="primary">Ajouter à notre histoire</button></form>{err && <p className="notice error">{err}</p>}<div className="timeline">{items.map(item=><article className="memory-item" key={item.id}><span className="timeline-dot"/><time>{new Date(item.memory_date).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</time><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}</article>)}</div></section>
}

function Moods({ space, uid }: { space: Space; uid: string }) {
  const [rows,setRows]=useState<Mood[]>([]); const [err,setErr]=useState('')
  async function load(){const {data,error}=await sb.from('duo_moods').select('id,user_id,mood,created_at').eq('space_id',space.id).order('created_at',{ascending:false}).limit(60);if(error)setErr(error.message);else setRows(data??[])}
  useEffect(()=>{load();const ch=sb.channel(`duo-moods-${space.id}`).on('postgres_changes',{event:'*',schema:'public',table:'duo_moods',filter:`space_id=eq.${space.id}`},load).subscribe();return()=>{sb.removeChannel(ch)}},[space.id])
  async function pick(mood:string){setErr('');const {error}=await sb.from('duo_moods').insert({space_id:space.id,user_id:uid,mood});if(error)setErr(error.message);else load()}
  return <section className="page"><div className="page-heading"><p className="eyebrow">PRENDRE DES NOUVELLES</p><h1>Comment va <em>ton cœur ?</em></h1><p>Un petit signe pour dire à l’autre comment tu te sens.</p></div><div className="panel mood-panel"><p>Choisis ton humeur du jour</p><div className="moods">{EMOJI.map(e=><button key={e} onClick={()=>pick(e)}>{e}</button>)}</div></div>{err&&<p className="notice error">{err}</p>}<h2 className="subheading">Vos dernières humeurs</h2><ul className="mood-history">{rows.map(r=><li key={r.id}><span>{r.mood}</span><b>{r.user_id===uid?'Moi':'Mon partenaire'}</b><time>{new Date(r.created_at).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</time></li>)}</ul></section>
}

function Me() { return <section className="page"><div className="page-heading"><p className="eyebrow">VOTRE ESPACE</p><h1>Votre <em>profil.</em></h1><p>Un endroit privé, partagé uniquement avec votre partenaire.</p></div><div className="panel"><div className="profile-heart">♡</div><h2>Votre bulle DUO</h2><p className="muted">Prenez soin de votre espace et de votre histoire.</p></div><button className="secondary signout" onClick={()=>sb.auth.signOut()}>Se déconnecter</button></section> }

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600;1,700&display=swap');
:root{font-family:'DM Sans',sans-serif;color:#f8f3fa;background:#100d19;font-synthesis:none}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -15%,#342044 0,#100d19 55%);min-height:100vh}button,input,textarea{font:inherit}button{cursor:pointer}button:disabled{opacity:.55;cursor:wait}.center{min-height:100vh;display:grid;place-items:center;color:#d9c6e5}.auth{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px 18px;gap:16px}.auth-brand{text-align:center;margin-bottom:12px}.auth-brand h1{font-size:36px;letter-spacing:8px;margin:5px 0}.auth-brand p,.muted{color:#a99bb2}.brand-mark{font-size:34px;color:#e7a6c6}.panel{background:linear-gradient(145deg,rgba(42,31,54,.94),rgba(27,22,38,.96));border:1px solid #493651;border-radius:22px;padding:22px;box-shadow:0 18px 55px #0003}.auth-panel,.setup-panel{width:min(100%,410px);display:flex;flex-direction:column;gap:13px}.panel h2{margin:0 0 5px}.panel input,.panel textarea,.auth-panel input,.setup-panel input{width:100%;background:#171321;border:1px solid #51405d;border-radius:12px;padding:14px;color:#fff;outline:none}.panel textarea{min-height:90px;resize:vertical}.panel input:focus,.panel textarea:focus{border-color:#d58db8}.primary,.secondary{border:0;border-radius:13px;padding:14px 18px;font-weight:700}.primary{background:linear-gradient(110deg,#bd70a5,#8664c8);color:white;box-shadow:0 8px 22px #a15e9b33}.secondary{background:#33273f;color:#eadcf0;border:1px solid #594363}.auth-links{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.auth-links a,.muted-link{color:#d9a7c9;cursor:pointer;font-size:13px}.notice{color:#e6c7dc;font-size:13px;line-height:1.5}.error{color:#ff9d9d}.invite-code{font-size:30px;letter-spacing:7px;text-align:center;padding:20px;background:#171321;border:1px dashed #b77eb3;border-radius:14px;color:#f0b8d4;font-weight:700}.app-shell{min-height:100vh;padding-bottom:90px}.topbar{height:66px;display:flex;align-items:center;justify-content:space-between;padding:0 max(20px,calc((100vw - 760px)/2));border-bottom:1px solid #ffffff12;background:#120e1ccc;position:sticky;top:0;z-index:4;backdrop-filter:blur(16px)}.mini-brand{font-weight:700;letter-spacing:4px}.mini-brand span{color:#e6a4c4;font-size:20px;margin-right:7px}.space-label{color:#c8b7d0;font-size:13px}.online-dot{width:8px;height:8px;border-radius:50%;background:#8bc6a4;box-shadow:0 0 12px #8bc6a4}.main-view{max-width:720px;margin:0 auto;padding:30px 20px 50px}.page{animation:appear .3s ease}@keyframes appear{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.eyebrow{font-size:10px;letter-spacing:2.2px;color:#c28bb4;font-weight:700;margin:0 0 10px;text-transform:uppercase}.page-heading{margin:8px 0 26px}.page-heading h1,.welcome-row h1{font-size:clamp(32px,7vw,46px);line-height:1.12;margin:0 0 12px;font-weight:600;letter-spacing:-1.5px}.page-heading h1 em,.welcome-row h1 em{font-family:'Playfair Display',serif;color:#e4a7c9;font-weight:600}.page-heading>p:last-child{color:#aa9caf;line-height:1.6;margin:0;max-width:520px}.welcome-row{display:flex;justify-content:space-between;align-items:center;margin:12px 0 28px}.welcome-row h1{font-size:38px}.heart-orbit{width:68px;height:68px;border:1px solid #8f608a;border-radius:50%;display:grid;place-items:center;color:#e9a9c9;font-size:34px;box-shadow:0 0 35px #bb75a52b}.couple-hero{position:relative;overflow:hidden;border-radius:24px;padding:26px;background:linear-gradient(125deg,#603c68,#322b58 60%,#29375b);margin-bottom:32px}.hero-glow{position:absolute;width:190px;height:190px;border-radius:50%;background:#e4a2c533;filter:blur(25px);right:-50px;top:-85px}.couple-hero h2{font-family:'Playfair Display',serif;font-size:30px;margin:8px 0}.couple-hero>p:not(.eyebrow){color:#e4d5e8}.light{color:#e9c0da}.hero-bottom{display:flex;justify-content:space-between;border-top:1px solid #ffffff35;padding-top:15px;margin-top:22px;font-size:12px;color:#f2ddec}.section-heading{display:flex;justify-content:space-between;align-items:end;margin:26px 0 14px}.section-heading h2,.subheading{margin:0;font-size:20px}.feature-card{width:100%;display:flex;align-items:center;text-align:left;gap:14px;padding:17px;border-radius:18px;border:1px solid #654765;background:linear-gradient(110deg,#382943,#25233e);color:#fff}.feature-icon{width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:#bd7eaa2b;color:#f0b6d4;font-size:24px}.feature-copy{flex:1;display:grid;gap:5px}.feature-copy small,.quick-card small{color:#b5a7bd;line-height:1.4}.feature-arrow{font-size:22px;color:#e6a8c9}.quick-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:13px}.quick-card{padding:17px;background:#211b2c;border:1px solid #3c3048;border-radius:17px;display:grid;gap:7px}.quick-card>span{font-size:23px;color:#d99dc0}.quick-card small{font-size:11px}.home-footnote{text-align:center;color:#84788c;font-size:12px;margin:30px 0}.bottom-nav{position:fixed;bottom:0;left:0;right:0;z-index:5;display:flex;justify-content:center;gap:0;padding:9px 8px calc(9px + env(safe-area-inset-bottom));background:#171220ed;border-top:1px solid #ffffff15;backdrop-filter:blur(18px)}.bottom-nav button{width:min(16.66%,100px);border:0;background:none;color:#81768a;display:grid;gap:4px;justify-items:center;padding:5px 0}.bottom-nav button span{font-size:21px}.bottom-nav button small{font-size:10px}.bottom-nav button.active{color:#e6a7c8}.async-note{display:flex;gap:13px;align-items:center;padding:15px;background:#292039;border:1px solid #57405e;border-radius:16px;margin-bottom:18px}.async-note>span{font-size:25px;color:#e8a9ca}.async-note div{display:grid;gap:4px}.async-note small{font-size:12px;color:#b9aabd;line-height:1.4}.game-list{display:grid;gap:11px}.game-card{display:flex;align-items:center;gap:13px;padding:15px;border-radius:18px;background:#211b2c;border:1px solid #3d3048}.game-icon{width:48px;height:48px;border-radius:15px;background:#4a3151;display:grid;place-items:center;font-size:24px}.game-info{flex:1}.game-info h3{font-size:15px;margin:0 0 4px}.game-info p{margin:0 0 5px;color:#c4b5ca;font-size:12px}.game-info small{color:#8f8198;font-size:10px}.round-action{width:38px;height:38px;border:1px solid #825b82;border-radius:50%;background:#3a2a43;color:#f1b9d4;font-size:22px}.history-heading{margin-top:32px}.empty-state{padding:24px;text-align:center;color:#9e91a6;background:#1d1827;border:1px dashed #493850;border-radius:16px}.empty-state span{display:block;font-size:25px;color:#d99fc2}.past-game{width:100%;display:flex;align-items:center;gap:12px;padding:14px 4px;border:0;border-bottom:1px solid #ffffff13;background:none;color:#fff;text-align:left}.past-game>span{font-size:23px;color:#dba2c3}.past-game div{flex:1;display:grid;gap:4px}.past-game small{font-size:11px;color:#a99caf}.past-game strong{font-size:22px;color:#d4a0c1}.back-link{border:0;background:none;color:#d9a3c3;padding:0;margin:0 0 24px;font-size:13px}.progress-track{height:6px;border-radius:9px;background:#33293b;overflow:hidden}.progress-track div{height:100%;background:linear-gradient(90deg,#c777a9,#8d70d1);transition:width .2s}.progress-label{text-align:right;color:#a999b1;font-size:11px}.question-card{padding:20px;margin:14px 0;background:#211b2c;border:1px solid #42344d;border-radius:18px}.question-number{font-size:10px;letter-spacing:2px;color:#c98db5;font-weight:700}.question-card h3{font-size:18px;line-height:1.4;margin:8px 0 15px}.answer-options{display:grid;gap:8px}.answer-option{display:flex;justify-content:space-between;text-align:left;padding:12px 14px;border:1px solid #4a3b53;border-radius:12px;background:#191522;color:#e9e0ec;font-size:13px}.answer-option.chosen{border-color:#d58ab6;background:#54364f;color:#fff}.answer-option span{color:#f3b6d5}.finish-button{width:100%;margin:15px 0}.waiting-card,.result-card{text-align:center;padding:24px;border:1px solid #63466a;border-radius:20px;background:linear-gradient(140deg,#34253f,#252440);margin-top:20px}.waiting-card>span,.result-card>span{font-size:32px;color:#e6a6c8}.waiting-card b{display:block;margin:8px}.waiting-card p,.result-card p{color:#b8aabd;font-size:13px;line-height:1.5}.result-card h2{font-family:'Playfair Display',serif}.comparison{display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;margin-top:15px;padding-top:13px;border-top:1px solid #ffffff20}.comparison small{color:#c38db2}.comparison b{font-size:12px}.msgs{display:flex;flex-direction:column;gap:12px;min-height:42vh;max-height:55vh;overflow:auto;padding:8px 0 20px}.bubble{align-self:flex-start;max-width:82%;padding:12px 15px;border-radius:16px 16px 16px 4px;background:#2a2235;color:#eee3ef;line-height:1.45;overflow-wrap:anywhere}.bubble.mine{align-self:flex-end;background:linear-gradient(120deg,#70466d,#594879);border-radius:16px 16px 4px 16px}.bubble small{display:block;text-align:right;color:#c9b7cc;font-size:10px;margin-top:5px}.compose{display:flex;gap:8px;position:sticky;bottom:80px}.compose input{flex:1;min-width:0;background:#211b2c;border:1px solid #4b3a54;border-radius:14px;padding:13px;color:#fff}.compose button{min-width:48px}.memory-form{display:grid;gap:11px}.memory-form h3{margin:0}.timeline{margin:26px 0 0 8px;padding-left:22px;border-left:1px solid #6b4b69}.memory-item{position:relative;padding:0 0 25px 8px}.timeline-dot{position:absolute;width:10px;height:10px;border-radius:50%;background:#e0a1c2;left:-28px;top:4px;box-shadow:0 0 12px #e0a1c288}.memory-item time{font-size:11px;color:#c58db4}.memory-item h3{margin:6px 0;font-size:17px}.memory-item p{margin:0;color:#b7aabb;line-height:1.5;font-size:13px}.mood-panel>p{margin-top:0}.moods{display:flex;justify-content:space-between;gap:7px}.moods button{border:1px solid #4d3d57;background:#211a2d;border-radius:14px;flex:1;padding:12px 4px;font-size:25px}.moods button:active{background:#583b59}.subheading{margin:28px 0 12px}.mood-history{list-style:none;padding:0;margin:0}.mood-history li{display:flex;align-items:center;gap:12px;padding:12px 3px;border-bottom:1px solid #ffffff12}.mood-history li span{font-size:24px}.mood-history li b{flex:1;font-size:13px}.mood-history li time{font-size:11px;color:#a99caf}.profile-heart{font-size:42px;color:#e6a7c8}.signout{width:100%;margin-top:18px}.muted-link{margin-top:8px}
@media(min-width:700px){.bottom-nav{bottom:18px;left:50%;right:auto;transform:translateX(-50%);width:min(600px,90vw);border:1px solid #44354e;border-radius:20px;padding:10px 14px}.app-shell{padding-bottom:110px}.main-view{padding-top:42px}.couple-hero{padding:34px}.page-heading h1{font-size:48px}}
@media(max-width:420px){.main-view{padding:24px 15px 35px}.topbar{padding:0 16px}.welcome-row h1{font-size:31px}.heart-orbit{width:55px;height:55px}.bottom-nav button small{font-size:9px}.bottom-nav button span{font-size:19px}.moods button{font-size:22px;padding:10px 2px}.game-card{padding:12px}.game-icon{width:42px;height:42px}.game-info h3{font-size:14px}}
`
