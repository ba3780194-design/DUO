import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase as sb } from './supabase'
import { registerSW, useInstall, isIOS, isStandalone, pushSupported, hasSubscription, enablePush, disablePush } from './push'

type Space = { id: string; name: string; created_at: string }
type Msg = { id: string; sender_id: string; content: string; created_at: string }
type Memory = { id: string; title: string; description: string | null; memory_date: string }
type Mood = { id: string; user_id: string; mood: string; note: string | null; created_at: string }
type Game = { id: string; space_id: string; title: string; game_type: string; created_by: string; created_at: string }
type Progress = { session_id: string; user_id: string; completed_at: string | null; score: number | null }
type Answers = { session_id: string; user_id: string; self_answers: string[]; partner_guesses: string[] }

const EMOJI = ['😔', '😕', '😐', '🙂', '😍']
const GAME_LIBRARY: Record<string, { title: string; questions: { q: string; options: string[] }[] }> = {
  compatibility: { title: 'Qui connaît le mieux l’autre ?', questions: [
    { q: 'Pour une soirée idéale, je préfère…', options: ['Un film et un plaid', 'Sortir et découvrir', 'Un dîner aux chandelles', 'Une soirée improvisée'] },
    { q: 'Le cadeau qui me ferait le plus plaisir…', options: ['Une lettre personnelle', 'Une expérience à deux', 'Une petite attention surprise', 'Quelque chose dont je rêve'] },
    { q: 'Pour me remonter le moral, il faut…', options: ['Me faire rire', 'M’écouter', 'Me prendre dans tes bras', 'Me laisser un peu de temps'] },
    { q: 'Mon voyage idéal serait…', options: ['La plage', 'La montagne', 'Une grande ville', 'Un endroit calme et isolé'] },
    { q: 'Ce que j’aime le plus dans notre relation…', options: ['Notre complicité', 'Nos conversations', 'Nos aventures', 'Notre tendresse'] }
  ] },
  preferences: { title: 'Tu préfères ?', questions: [
    { q: 'Une escapade à deux ?', options: ['Week-end à la mer', 'Cabane en montagne', 'Grande ville', 'Road trip surprise'] },
    { q: 'Notre soirée parfaite ?', options: ['Restaurant chic', 'Cuisine à la maison', 'Cinéma', 'Balade sous les étoiles'] },
    { q: 'Une surprise romantique ?', options: ['Une lettre', 'Un cadeau', 'Un voyage', 'Un moment inattendu'] },
    { q: 'Pour communiquer ?', options: ['Longs appels', 'Messages toute la journée', 'Notes vocales', 'Se parler en face'] },
    { q: 'Un dimanche ensemble ?', options: ['Rester au lit', 'Sortir explorer', 'Voir des amis', 'Faire une activité'] }
  ] },
  deep: { title: 'Questions profondes', questions: [
    { q: 'Qu’est-ce qui me rassure le plus ?', options: ['Les paroles', 'Les gestes', 'La présence', 'La confiance'] },
    { q: 'Dans notre relation, je valorise surtout…', options: ['L’honnêteté', 'La tendresse', 'La liberté', 'Le soutien'] },
    { q: 'Quand je traverse une difficulté, j’ai besoin…', options: ['D’écoute', 'De conseils', 'De temps seul', 'D’encouragements'] },
    { q: 'Ce qui construit une relation durable…', options: ['La communication', 'Le respect', 'Les projets communs', 'Les petites attentions'] },
    { q: 'Un rêve que j’aimerais partager…', options: ['Voyager ensemble', 'Construire un foyer', 'Créer un projet', 'Découvrir le monde'] }
  ] }
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => { registerSW() }, [])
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
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('')
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(''); setBusy(true)
    try {
      if (mode === 'reset') { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); setMsg(error ? error.message : 'Lien de réinitialisation envoyé.'); return }
      const { error, data } = mode === 'up'
        ? await sb.auth.signUp({ email, password: pw, options: { data: { display_name: name } } })
        : await sb.auth.signInWithPassword({ email, password: pw })
      if (error) setMsg(error.message)
      else if (mode === 'up' && !data.session) setMsg('Compte créé ! Confirme ton adresse email pour te connecter.')
    } finally { setBusy(false) }
  }
  return <main className="auth"><div className="brand-mark">✦</div><h1 className="logo">DUO</h1><p className="tag">Deux personnes. Une histoire. Un univers.</p>
    <form className="card auth-card" onSubmit={submit}>
      {mode === 'up' && <input placeholder="Ton pseudonyme" value={name} onChange={e => setName(e.target.value)} required />}
      <input type="email" placeholder="Adresse email" value={email} onChange={e => setEmail(e.target.value)} required />
      {mode !== 'reset' && <input type="password" minLength={8} placeholder="Mot de passe (8 caractères minimum)" value={pw} onChange={e => setPw(e.target.value)} required />}
      <button className="btn" disabled={busy}>{busy ? 'Patiente…' : mode === 'in' ? 'Se connecter' : mode === 'up' ? 'Créer mon compte' : 'Envoyer le lien'}</button>
      {msg && <p className="note">{msg}</p>}
      <div className="links">{mode !== 'in' && <a onClick={() => { setMode('in'); setMsg('') }}>Connexion</a>}{mode !== 'up' && <a onClick={() => { setMode('up'); setMsg('') }}>Inscription</a>}{mode === 'in' && <a onClick={() => { setMode('reset'); setMsg('') }}>Mot de passe oublié</a>}</div>
    </form>
  </main>
}

function Private({ session }: { session: Session }) {
  const uid = session.user.id; const [space, setSpace] = useState<Space | null | undefined>(undefined); const [error, setError] = useState('')
  async function load() {
    setError('')
    const { data: member, error: memberError } = await sb.from('duo_members').select('space_id').eq('user_id', uid).maybeSingle()
    if (memberError) { setError(memberError.message); setSpace(null); return }
    if (!member) { setSpace(null); return }
    const { data, error: spaceError } = await sb.from('duo_spaces').select('id,name,created_at').eq('id', member.space_id).single()
    if (spaceError) { setError(spaceError.message); setSpace(null); return }
    setSpace(data)
  }
  useEffect(() => { load() }, [uid])
  if (space === undefined) return <div className="center">Chargement de ton espace…</div>
  if (!space) return <Setup onDone={load} error={error} />
  return <Shell space={space} uid={uid} name={String(session.user.user_metadata?.display_name ?? '')} onLeft={load} />
}

function Setup({ onDone, error: initialError }: { onDone: () => void; error: string }) {
  const [name, setName] = useState('Notre univers'); const [code, setCode] = useState(''); const [created, setCreated] = useState(''); const [err, setErr] = useState(initialError); const [busy, setBusy] = useState(false)
  async function create(e: FormEvent) { e.preventDefault(); setErr(''); setBusy(true); try { const { data, error } = await sb.rpc('duo_create_space', { p_name: name }); if (error) { setErr(error.message); return }; const result = data as { invite_code?: string } | null; if (!result?.invite_code) { setErr('Espace créé, mais le code invitation est introuvable.'); return }; setCreated(result.invite_code) } finally { setBusy(false) } }
  async function join(e: FormEvent) { e.preventDefault(); setErr(''); setBusy(true); try { const { error } = await sb.rpc('duo_join_space', { p_invite_code: code.trim() }); if (error) { setErr(error.message); return }; onDone() } finally { setBusy(false) } }
  if (created) return <main className="auth"><h1 className="logo">DUO</h1><div className="card"><h2>Votre univers est prêt ❤️</h2><p>Partage ce code avec ton partenaire :</p><p className="code">{created}</p><button className="btn" onClick={onDone}>Entrer dans DUO</button></div></main>
  return <main className="auth"><h1 className="logo">DUO</h1><p className="tag">Votre histoire commence ici.</p><form className="card" onSubmit={create}><h2>Créer notre univers</h2><input placeholder="Nom de votre espace" value={name} onChange={e => setName(e.target.value)} required /><button className="btn" disabled={busy}>Créer mon espace</button></form><form className="card" onSubmit={join}><h2>Rejoindre mon partenaire</h2><input placeholder="Code d'invitation" value={code} onChange={e => setCode(e.target.value)} required /><button className="btn ghost" disabled={busy}>Rejoindre</button></form>{err && <p className="note err">{err}</p>}<a className="note" onClick={() => sb.auth.signOut()}>Se déconnecter</a></main>
}

const TABS = ['home', 'games', 'chat', 'story', 'mood', 'me'] as const
type Tab = typeof TABS[number]
function initialTab(): Tab { const t = new URLSearchParams(location.search).get('tab') ?? ''; return (TABS as readonly string[]).includes(t) ? (t as Tab) : 'home' }
function Shell({ space, uid, name, onLeft }: { space: Space; uid: string; name: string; onLeft: () => void }) {
  const [tab, setTab] = useState<Tab>(initialTab())
  const tabs = [['home', 'Accueil', '✦'], ['games', 'Jeux', '♡'], ['chat', 'Messages', '✉'], ['story', 'Histoire', '❖'], ['mood', 'Humeur', '☾'], ['me', 'Profil', '●']] as const
  return <div className="shell"><div className="view">
    {tab === 'home' && <Home space={space} onGames={() => setTab('games')} onChat={() => setTab('chat')} onStory={() => setTab('story')} />}
    {tab === 'games' && <Games space={space} uid={uid} />}
    {tab === 'chat' && <Chat space={space} uid={uid} />}
    {tab === 'story' && <Story space={space} uid={uid} />}
    {tab === 'mood' && <Moods space={space} uid={uid} />}
    {tab === 'me' && <Me name0={name} onLeft={onLeft} />}
  </div><nav className="tabbar">{tabs.map(([key, label, symbol]) => <button key={key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}><span>{symbol}</span>{label}</button>)}</nav></div>
}

function Home({ space, onGames, onChat, onStory }: { space: Space; onGames: () => void; onChat: () => void; onStory: () => void }) {
  const [today] = useState(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))
  return <section className="home-page"><div className="topline"><span className="eyebrow">VOTRE ESPACE PRIVÉ</span><span className="date-pill">{today}</span></div>
    <div className="hero hero-new"><div className="hero-orbit">♡</div><p className="names">Bienvenue dans</p><h1 className="logo">{space.name}</h1><p className="hero-sub">Un petit monde qui n'appartient qu'à vous deux.</p><div className="hero-footer"><span>✦</span><span>À deux, tout prend une autre dimension</span><span>✦</span></div></div>
    <div className="section-heading"><div><span className="eyebrow">À FAIRE ENSEMBLE</span><h2>Votre moment à deux</h2></div></div>
    <button className="feature-card game-feature" onClick={onGames}><span className="feature-icon">♡</span><span className="feature-copy"><b>Un jeu pour mieux se connaître</b><small>Répondez chacun à votre rythme, découvrez vos résultats ensemble.</small></span><span className="feature-arrow">↗</span></button>
    <div className="quick-grid"><button className="mini-card mini-action" onClick={onChat}><span>✉</span><b>Un mot doux</b><small>Ouvrir vos messages</small></button><button className="mini-card mini-action" onClick={onStory}><span>✧</span><b>Un souvenir</b><small>Ajouter un moment</small></button></div>
    <p className="home-quote">« Les plus belles histoires se construisent dans les petits moments. »</p>
  </section>
}

function Games({ space, uid }: { space: Space; uid: string }) {
  const [games, setGames] = useState<Game[]>([]); const [progress, setProgress] = useState<Progress[]>([]); const [active, setActive] = useState<Game | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [gameType, setGameType] = useState('compatibility')
  async function load() {
    const { data, error } = await sb.from('duo_game_sessions').select('id,space_id,title,game_type,created_by,created_at').eq('space_id', space.id).order('created_at', { ascending: false })
    if (error) { setErr(error.message); return }
    setGames(data ?? [])
    if (data?.length) { const { data: p, error: pe } = await sb.from('duo_game_progress').select('session_id,user_id,completed_at,score').in('session_id', data.map(g => g.id)); if (pe) setErr(pe.message); else setProgress(p ?? []) }
  }
  useEffect(() => { load() }, [space.id])
  async function createGame() {
    setErr(''); setBusy(true)
    try {
      const chosen = GAME_LIBRARY[gameType] ?? GAME_LIBRARY.compatibility
      const { data, error } = await sb.from('duo_game_sessions').insert({ space_id: space.id, title: chosen.title, game_type: gameType, created_by: uid }).select('id,space_id,title,game_type,created_by,created_at').single()
      if (error) { setErr(error.message); return }
      const { error: pe } = await sb.from('duo_game_progress').insert({ session_id: data.id, user_id: uid })
      if (pe) { setErr(pe.message); return }
      await load(); setActive(data)
    } finally { setBusy(false) }
  }
  async function openGame(game: Game) {
    setErr('')
    const { error } = await sb.from('duo_game_progress').upsert({ session_id: game.id, user_id: uid }, { onConflict: 'session_id,user_id', ignoreDuplicates: true })
    if (error) { setErr(error.message); return }
    setActive(game)
  }
  if (active) return <GamePlay game={active} uid={uid} onBack={() => { setActive(null); load() }} />
  return <section className="games-page"><div className="page-intro"><span className="eyebrow">COMPLICITÉ & DÉCOUVERTE</span><h2>Vos jeux à deux</h2><p>Pas besoin d'être connectés en même temps. Chacun joue quand il le souhaite.</p></div>
    <div className="game-cover"><div className="game-cover-art"><span>♡</span><i>✦</i><b>DUO</b></div><div className="game-cover-text"><span className="eyebrow">CHOISIS TON JEU</span><h3>{(GAME_LIBRARY[gameType] ?? GAME_LIBRARY.compatibility).title}</h3><p>Chacun répond à son rythme. Les réponses restent privées jusqu’à ce que vous ayez tous les deux terminé.</p><select className="game-select" value={gameType} onChange={e => setGameType(e.target.value)}><option value="compatibility">Qui connaît le mieux l’autre ?</option><option value="preferences">Tu préfères ?</option><option value="deep">Questions profondes</option></select><button className="btn" onClick={createGame} disabled={busy}>{busy ? 'Préparation…' : 'Créer une partie'}</button></div></div>
    <div className="section-heading"><div><span className="eyebrow">VOTRE HISTORIQUE</span><h2>Parties partagées</h2></div></div>
    {games.length === 0 ? <div className="empty-state"><span>✧</span><b>Votre première partie vous attend</b><p>Créez une partie. Votre partenaire pourra la rejoindre depuis son compte.</p></div> : <div className="game-list">{games.map(g => { const gp = progress.filter(p => p.session_id === g.id); const done = gp.filter(p => p.completed_at).length; const mine = gp.find(p => p.user_id === uid); return <button className="game-row" key={g.id} onClick={() => openGame(g)}><span className="game-row-icon">♡</span><span className="game-row-copy"><b>{g.title}</b><small>{done === 2 ? 'Vos réponses sont prêtes à être comparées' : done === 1 ? 'Une réponse terminée · en attente de l’autre' : 'Partie en cours · jouez à votre rythme'}</small></span><span className="game-status">{mine?.completed_at ? 'Terminé' : 'Jouer'} ↗</span></button> })}</div>}
    {err && <p className="note err">{err}</p>}
  </section>
}

function GamePlay({ game, uid, onBack }: { game: Game; uid: string; onBack: () => void }) {
  const questions = (GAME_LIBRARY[game.game_type] ?? GAME_LIBRARY.compatibility).questions
  const [step, setStep] = useState(0); const [selfAnswers, setSelfAnswers] = useState<string[]>(Array(questions.length).fill('')); const [guesses, setGuesses] = useState<string[]>(Array(questions.length).fill(''))
  const [progress, setProgress] = useState<Progress[]>([]); const [answers, setAnswers] = useState<Answers[]>([]); const [done, setDone] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  async function load() {
    const { data: p, error: pe } = await sb.from('duo_game_progress').select('session_id,user_id,completed_at,score').eq('session_id', game.id)
    if (pe) { setErr(pe.message); return }
    setProgress(p ?? [])
    const mine = p?.find(x => x.user_id === uid)
    if (mine?.completed_at) { setDone(true); const { data: a, error: ae } = await sb.from('duo_game_answers').select('session_id,user_id,self_answers,partner_guesses').eq('session_id', game.id); if (ae) setErr(ae.message); else setAnswers(a ?? []) }
  }
  useEffect(() => {
    load()
    const channel = sb.channel(`duo-game-progress-${game.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'duo_game_progress', filter: `session_id=eq.${game.id}` }, load)
      .subscribe()
    return () => { sb.removeChannel(channel) }
  }, [game.id, uid])
  async function finish() {
    if (selfAnswers.some(x => !x) || guesses.some(x => !x)) { setErr('Réponds aux deux parties avant de terminer.'); return }
    setBusy(true); setErr('')
    try {
      const { error: ae } = await sb.from('duo_game_answers').upsert({ session_id: game.id, user_id: uid, self_answers: selfAnswers, partner_guesses: guesses }, { onConflict: 'session_id,user_id' })
      if (ae) { setErr(ae.message); return }
      const { error: pe } = await sb.from('duo_game_progress').upsert({ session_id: game.id, user_id: uid, completed_at: new Date().toISOString() }, { onConflict: 'session_id,user_id' })
      if (pe) { setErr(pe.message); return }
      setDone(true); await load()
    } finally { setBusy(false) }
  }
  const bothDone = progress.length >= 2 && progress.every(p => !!p.completed_at)
  const partner = answers.find(a => a.user_id !== uid)
  const mine = answers.find(a => a.user_id === uid)
  const score = partner && mine ? partner.self_answers.reduce((n, answer, i) => n + (mine.partner_guesses[i] === answer ? 1 : 0), 0) : 0
  if (done && bothDone && partner && mine) return <section className="game-play"><button className="back-link" onClick={onBack}>← Retour aux jeux</button><div className="result-card"><span className="eyebrow">VOTRE RÉSULTAT</span><div className="result-heart">♡</div><h2>{score}/{questions.length}</h2><p>Tu as deviné {score} réponse{score > 1 ? 's' : ''} de ton partenaire !</p><div className="result-lines">{questions.map((q, i) => <div key={q.q} className="result-line"><b>{q.q}</b><small>Sa réponse : {partner.self_answers[i]}</small><small>Ta prédiction : {mine.partner_guesses[i]}</small><span>{mine.partner_guesses[i] === partner.self_answers[i] ? '✓' : '♡'}</span></div>)}</div></div></section>
  if (done) return <section className="game-play"><button className="back-link" onClick={onBack}>← Retour aux jeux</button><div className="waiting-card"><span className="waiting-heart">♡</span><h2>À toi de patienter…</h2><p>Tes réponses sont enregistrées. Ton partenaire peut jouer quand il le souhaite. Vous découvrirez vos résultats lorsque vous aurez tous les deux terminé.</p><div className="waiting-dots"><i></i><i></i><i></i></div></div></section>
  return <section className="game-play"><button className="back-link" onClick={onBack}>← Retour aux jeux</button><div className="page-intro"><span className="eyebrow">PARTIE PRIVÉE</span><h2>{game.title}</h2><p>Réponds d'abord pour toi, puis devine ce que ton partenaire répondrait.</p></div>
    <div className="step-switch"><button className={step === 0 ? 'selected' : ''} onClick={() => setStep(0)}>① Mes réponses</button><button className={step === 1 ? 'selected' : ''} onClick={() => setStep(1)}>② Mes prédictions</button></div>
    <div className="question-card"><span className="eyebrow">QUESTION {questions.findIndex((q, i) => (step === 0 ? !selfAnswers[i] : !guesses[i])) + 1 || questions.length} / {questions.length}</span><h3>{questions.find((q, i) => !(step === 0 ? selfAnswers[i] : guesses[i]))?.q || 'Toutes les réponses sont prêtes !'}</h3>
      {questions.map((q, i) => <div className="answer-question" key={q.q}><b>{i + 1}. {q.q}</b><div className="answer-options">{q.options.map(opt => <button key={opt} className={(step === 0 ? selfAnswers[i] : guesses[i]) === opt ? 'chosen' : ''} onClick={() => { if (step === 0) setSelfAnswers(old => old.map((v, n) => n === i ? opt : v)); else setGuesses(old => old.map((v, n) => n === i ? opt : v)) }}>{opt}</button>)}</div></div>)}
    </div>
    {err && <p className="note err">{err}</p>}<button className="btn finish-btn" onClick={finish} disabled={busy}>{busy ? 'Enregistrement…' : 'Terminer ma partie'}</button>
  </section>
}

function Chat({ space, uid }: { space: Space; uid: string }) {
  const [list, setList] = useState<Msg[]>([]); const [message, setMessage] = useState(''); const [err, setErr] = useState('')
  const [partnerTyping, setPartnerTyping] = useState(false)
  const end = useRef<HTMLDivElement>(null); const lastPing = useRef(0)
  async function load() { const { data, error } = await sb.from('duo_messages').select('id,sender_id,content,created_at').eq('space_id', space.id).order('created_at').limit(200); if (error) setErr(error.message); else setList(data ?? []) }
  // Écrit "je tape" (au plus une fois toutes les 2,5 s). Les erreurs sont ignorées : ce n'est pas vital.
  async function ping(value: string) {
    try {
      const { data } = await sb.from('duo_typing').update({ updated_at: value }).eq('space_id', space.id).eq('user_id', uid).select('user_id')
      if (!data || data.length === 0) await sb.from('duo_typing').insert({ space_id: space.id, user_id: uid, updated_at: value })
    } catch { /* ignoré */ }
  }
  // On ne compare plus les horloges des deux téléphones : on regarde si la valeur a CHANGÉ récemment.
  const seen = useRef({ value: '', at: 0 })
  async function checkPartner() {
    try {
      const { data } = await sb.from('duo_typing').select('updated_at').eq('space_id', space.id).neq('user_id', uid).order('updated_at', { ascending: false }).limit(1)
      const v = data?.[0]?.updated_at ?? ''
      if (v !== seen.current.value) seen.current = { value: v, at: Date.now() }
      const stopped = !v || Date.parse(v) < 86400000
      setPartnerTyping(!stopped && Date.now() - seen.current.at < 4500)
    } catch { /* ignoré */ }
  }
  useEffect(() => {
    load()
    const channel = sb.channel(`duo-messages-${space.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'duo_messages', filter: `space_id=eq.${space.id}` }, load).subscribe()
    const timer = setInterval(checkPartner, 1500)
    return () => { clearInterval(timer); sb.removeChannel(channel); ping(new Date(0).toISOString()) }
  }, [space.id])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [list.length, partnerTyping])
  function onType(value: string) {
    setMessage(value)
    if (value && Date.now() - lastPing.current > 2500) { lastPing.current = Date.now(); ping(new Date().toISOString()) }
  }
  async function send(e: FormEvent) {
    e.preventDefault(); const content = message.trim(); if (!content) return
    setErr(''); setMessage(''); lastPing.current = 0; ping(new Date(0).toISOString())
    const { error } = await sb.from('duo_messages').insert({ space_id: space.id, sender_id: uid, content })
    if (error) { setErr(error.message); setMessage(content); return }
    load()
  }
  return <section className="chat"><div className="page-intro"><span className="eyebrow">VOTRE BULLE PRIVÉE</span><h2>Nos messages</h2></div><div className="msgs">{list.length === 0 && <p className="note">Écrivez votre premier message ❤️</p>}{list.map(item => <div key={item.id} className={'bubble ' + (item.sender_id === uid ? 'mine' : '')}>{item.content}<small>{new Date(item.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small></div>)}{partnerTyping && <p className="note">Votre partenaire écrit…</p>}<div ref={end} /></div>{err && <p className="note err">{err}</p>}<form className="compose" onSubmit={send}><input value={message} onChange={e => onType(e.target.value)} placeholder="Écris un message…" maxLength={5000} /><button className="btn">Envoyer</button></form></section>
}

function Story({ space, uid }: { space: Space; uid: string }) {
  const [items, setItems] = useState<Memory[]>([]); const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [date, setDate] = useState(new Date().toISOString().slice(0, 10)); const [err, setErr] = useState('')
  async function load() { const { data, error } = await sb.from('duo_memories').select('id,title,description,memory_date').eq('space_id', space.id).order('memory_date', { ascending: false }); if (error) setErr(error.message); else setItems(data ?? []) }
  useEffect(() => { load() }, [space.id])
  async function add(e: FormEvent) { e.preventDefault(); setErr(''); const { error } = await sb.from('duo_memories').insert({ space_id: space.id, created_by: uid, title, description: body || null, memory_date: date }); if (error) { setErr(error.message); return }; setTitle(''); setBody(''); load() }
  return <section><div className="page-intro"><span className="eyebrow">VOS INSTANTS PRÉCIEUX</span><h2>Notre histoire</h2><p>Gardez une trace des moments qui comptent.</p></div><form className="card" onSubmit={add}><input placeholder="Titre du souvenir" value={title} onChange={e => setTitle(e.target.value)} required /><textarea placeholder="Racontez ce beau moment…" value={body} onChange={e => setBody(e.target.value)} /><input type="date" value={date} onChange={e => setDate(e.target.value)} required /><button className="btn">Ajouter ce souvenir</button></form>{err && <p className="note err">{err}</p>}<ol className="timeline">{items.map(item => <li key={item.id}><time>{new Date(item.memory_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</time><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}</li>)}</ol></section>
}

function Moods({ space, uid }: { space: Space; uid: string }) {
  const [rows, setRows] = useState<Mood[]>([]); const [err, setErr] = useState('')
  async function load() { const { data, error } = await sb.from('duo_moods').select('id,user_id,mood,note,created_at').eq('space_id', space.id).order('created_at', { ascending: false }).limit(60); if (error) setErr(error.message); else setRows(data ?? []) }
  useEffect(() => { load(); const channel = sb.channel(`duo-moods-${space.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'duo_moods', filter: `space_id=eq.${space.id}` }, load).subscribe(); return () => { sb.removeChannel(channel) } }, [space.id])
  async function pick(mood: string) { setErr(''); const { error } = await sb.from('duo_moods').insert({ space_id: space.id, user_id: uid, mood }); if (error) setErr(error.message); else load() }
  return <section><div className="page-intro"><span className="eyebrow">PRENDRE DES NOUVELLES</span><h2>Notre humeur</h2><p>Un petit signe pour dire comment tu te sens aujourd'hui.</p></div><div className="card mood-card"><p>Comment te sens-tu aujourd'hui ?</p><div className="moods">{EMOJI.map(emoji => <button key={emoji} onClick={() => pick(emoji)} aria-label={`Choisir ${emoji}`}>{emoji}</button>)}</div></div>{err && <p className="note err">{err}</p>}<ul className="hist">{rows.map(row => <li key={row.id}><span>{row.mood}</span><b>{row.user_id === uid ? 'Moi' : 'Mon partenaire'}</b><time>{new Date(row.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</time></li>)}</ul></section>
}

function Me({ name0, onLeft }: { name0: string; onLeft: () => void }) {
  const [name, setName] = useState(name0); const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  const [pushOn, setPushOn] = useState(false); const [busy, setBusy] = useState(false)
  const inst = useInstall()
  useEffect(() => { if (pushSupported() && Notification.permission === 'granted') hasSubscription().then(setPushOn).catch(() => {}) }, [])
  async function saveName(e: FormEvent) { e.preventDefault(); setErr(''); setMsg(''); const { error } = await sb.auth.updateUser({ data: { display_name: name.trim() } }); if (error) setErr(error.message); else setMsg('Pseudo enregistré.') }
  async function togglePush() { setBusy(true); setErr(''); const r = pushOn ? await disablePush() : await enablePush(); if (r) setErr(r); else setPushOn(!pushOn); setBusy(false) }
  async function leave() {
    if (!confirm('Quitter votre espace DUO ? Si votre partenaire est déjà parti, TOUT l’espace (messages, souvenirs, jeux) sera supprimé définitivement.')) return
    const { error } = await sb.rpc('duo_leave_space'); if (error) setErr(error.message); else onLeft()
  }
  return <section><div className="page-intro"><span className="eyebrow">VOTRE COMPTE</span><h2>Mon profil</h2></div>
    <form className="card" onSubmit={saveName}><h3>Pseudo</h3><input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="Votre pseudo" /><button className="btn">Enregistrer</button></form>
    <div className="card stack"><h3>Application</h3>
      {isStandalone() ? <p className="note">DUO est installée sur cet appareil ✓</p>
        : inst.canInstall ? <button className="btn" onClick={inst.install}>Installer DUO sur cet appareil</button>
        : isIOS() ? <p className="note">Sur iPhone : touchez le bouton Partager de Safari, puis « Sur l’écran d’accueil ».</p>
        : <p className="note">Dans le menu de votre navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>}
    </div>
    <div className="card stack"><h3>Notifications</h3>
      {pushSupported()
        ? <><button className={'btn' + (pushOn ? ' ghost' : '')} disabled={busy} onClick={togglePush}>{pushOn ? 'Désactiver les notifications' : 'Activer les notifications'}</button><p className="note">Vous serez prévenu(e) à chaque nouveau message de votre partenaire.</p></>
        : <p className="note">{isIOS() && !isStandalone() ? 'Sur iPhone, installez d’abord DUO sur l’écran d’accueil, puis rouvrez-la d’ici pour activer les notifications.' : 'Les notifications ne sont pas disponibles ici (navigateur non compatible ou configuration incomplète).'}</p>}
    </div>
    {msg && <p className="note">{msg}</p>}{err && <p className="note err">{err}</p>}
    <div className="stack"><button className="btn ghost" onClick={() => sb.auth.signOut()}>Se déconnecter</button><button className="btn danger" onClick={leave}>Quitter l’espace</button></div></section>
}
