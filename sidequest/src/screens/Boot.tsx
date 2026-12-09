import { useState } from 'react'
import { motion } from 'motion/react'
import { useGame } from '../lib/store'
import { supabaseConfigured } from '../lib/backend/supabase'
import { Icon } from '../components/Icon'
import { Spinner } from '../components/ui'
import { sfx } from '../lib/sfx'

/** Animated sunset skyline – original artwork drawn in SVG. */
export function SunsetScene({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#13121A_0%,#1e1631_38%,#3a1f45_58%,#13121A_100%)]" />
      <motion.svg viewBox="0 0 400 400" className="absolute left-1/2 top-[18%] w-[min(120vw,620px)] -translate-x-1/2" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.8, ease: [0.2, 0.8, 0.2, 1] }}>
        <defs>
          <linearGradient id="sunG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F2CE83" />
            <stop offset=".45" stopColor="#FFAD76" />
            <stop offset="1" stopColor="#F498C3" />
          </linearGradient>
          <clipPath id="sunC">
            <circle cx="200" cy="200" r="150" />
          </clipPath>
        </defs>
        <circle cx="200" cy="200" r="150" fill="url(#sunG)" />
        <g clipPath="url(#sunC)" fill="#1e1631">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={i} x="40" y={222 + i * i * 2.2 + i * 12} width="320" height={3 + i * 1.6} />
          ))}
        </g>
      </motion.svg>
      {/* skyline */}
      <svg viewBox="0 0 1200 300" preserveAspectRatio="none" className="absolute bottom-[30%] h-[22vh] w-full">
        <path
          d="M0 300V210h40v-30h30v50h25V150h45v80h20v-60h35v-40h30v100h25V120h20V90h30v140h30v-70h40v90h25V170h35v-50h25v110h30v-60h45v80h20V140h30v-30h25v120h35v-70h30v100h25V160h40v70h30v-90h35v60h30V130h20v-40h30v150h40v-80h30v60h35v-40h40v90h30V200h45v100Z"
          fill="#120f1c"
        />
        {[120, 260, 430, 610, 820, 990].map((x, i) => (
          <rect key={x} x={x} y={170 + (i % 3) * 15} width="4" height="4" fill={i % 2 ? '#F498C3' : '#FFAD76'} opacity=".8" />
        ))}
      </svg>
      {/* palms */}
      <svg viewBox="0 0 200 300" className="absolute bottom-[26%] left-[-4%] h-[34vh]" fill="#0d0b14">
        <path d="M96 300c4-70 8-140 24-210l6 2c-14 70-18 140-20 208Z" />
        <path d="M122 88c-30-20-70-18-96 4 30-6 60-4 92 10ZM124 86c10-34 40-56 74-56-30 14-50 34-66 62ZM122 90c34-12 66 0 80 26-28-14-52-18-78-16ZM120 92c-20 6-40 26-48 54 16-20 34-38 54-44ZM124 90c4 24 0 50-14 70 22-18 28-44 22-70Z" />
      </svg>
      <svg viewBox="0 0 200 300" className="absolute right-[-6%] bottom-[25%] h-[28vh] -scale-x-100" fill="#0d0b14">
        <path d="M96 300c4-70 8-140 24-210l6 2c-14 70-18 140-20 208Z" />
        <path d="M122 88c-30-20-70-18-96 4 30-6 60-4 92 10ZM124 86c10-34 40-56 74-56-30 14-50 34-66 62ZM122 90c34-12 66 0 80 26-28-14-52-18-78-16ZM120 92c-20 6-40 26-48 54 16-20 34-38 54-44Z" />
      </svg>
      {/* neon grid floor */}
      <div className="absolute inset-x-0 bottom-0 h-[31%] overflow-hidden [perspective:300px]">
        <div
          className="absolute inset-x-[-50%] top-0 h-[200%] origin-top [transform:rotateX(62deg)]"
          style={{
            backgroundImage: 'linear-gradient(rgb(244 152 195 / .5) 1px, transparent 1px), linear-gradient(90deg, rgb(161 138 255 / .45) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            animation: 'grid-move 2.4s linear infinite',
            maskImage: 'linear-gradient(180deg, black, transparent 80%)',
          }}
        />
      </div>
      <style>{`@keyframes grid-move{from{background-position:0 0}to{background-position:0 48px}}`}</style>
    </div>
  )
}

export function Boot() {
  const { chooseMode } = useGame()
  const online = supabaseConfigured()
  return (
    <div className="fixed inset-0 overflow-hidden bg-midnight">
      <SunsetScene />
      <div className="relative flex h-full flex-col items-center justify-between px-6 pt-[calc(var(--safe-top)+8vh)] pb-[calc(var(--safe-bottom)+6vh)] text-center">
        <div>
          <motion.div className="label !text-[0.7rem] !tracking-[0.5em] !text-sunset" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
            Life is an Open World
          </motion.div>
          <motion.h1
            className="display mt-3 text-[clamp(4rem,21vw,9rem)] leading-[0.82] text-ink"
            initial={{ opacity: 0, scale: 1.3, filter: 'blur(12px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ delay: 0.3, duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ textShadow: '0 0 40px rgb(244 152 195 / .6), 0 4px 0 #A18AFF' }}
          >
            Side
            <br />
            Quest
          </motion.h1>
        </div>
        <motion.div className="w-full max-w-sm space-y-3" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
          {online && (
            <button
              className="btn btn-primary w-full !py-4 !text-lg"
              onClick={() => {
                sfx.mission()
                void chooseMode('supabase')
              }}
            >
              Press Start
            </button>
          )}
          <button
            className={`btn w-full ${online ? 'btn-ghost' : 'btn-primary !py-4 !text-lg'}`}
            onClick={() => {
              sfx.mission()
              void chooseMode('demo')
            }}
          >
            <Icon name="play" size={18} /> Demo-Modus
          </button>
          <p className="text-xs text-mute">
            {online ? 'Der Demo-Modus läuft nur lokal in diesem Browser – mit simulierter Partnerin.' : 'Online-Modus nicht konfiguriert – der Demo-Modus läuft komplett lokal in diesem Browser.'}
          </p>
          <p className="display pt-2 text-sm tracking-[0.2em] text-white/40">Your World. Your Story. Your Game.</p>
        </motion.div>
      </div>
    </div>
  )
}

export function Loading({ text = 'Lade Welt …' }: { text?: string }) {
  return (
    <div className="fixed inset-0 grid place-items-center bg-midnight">
      <div className="flex flex-col items-center gap-4">
        <div className="display sunset-text text-5xl">SQ</div>
        <Spinner size={28} />
        <div className="label">{text}</div>
      </div>
    </div>
  )
}

export function Auth() {
  const { backend, refresh, leaveMode } = useGame()
  const [mode, setMode] = useState<'login' | 'register'>('register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  return (
    <div className="fixed inset-0 overflow-y-auto bg-midnight">
      <SunsetScene className="opacity-60" />
      <div className="relative mx-auto flex min-h-full max-w-sm flex-col justify-center px-6 py-10">
        <h1 className="display text-6xl">{mode === 'register' ? 'Neues Spiel' : 'Weiterspielen'}</h1>
        <p className="mt-2 text-mute">{mode === 'register' ? 'Erstelle deinen Account – dein Profil bleibt privat.' : 'Willkommen zurück.'}</p>
        <form
          className="panel mt-8 space-y-3 rounded-[26px] p-5"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!backend) return
            setBusy(true)
            setError(null)
            setInfo(null)
            try {
              if (mode === 'register') {
                const r = await backend.signUp(email.trim(), password)
                if (r.needsConfirmation) {
                  setInfo('Fast geschafft! Bestätige deine E-Mail-Adresse über den Link, den wir dir geschickt haben, und melde dich dann an.')
                  setMode('login')
                  return
                }
              } else await backend.signIn(email.trim(), password)
              await refresh()
            } catch (x) {
              setError(x instanceof Error ? x.message : String(x))
            } finally {
              setBusy(false)
            }
          }}
        >
          <label className="block">
            <span className="label">E-Mail</span>
            <input className="field mt-1" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Passwort</span>
            <input className="field mt-1" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p className="text-sm text-danger">{error}</p>}
          {info && <p className="text-sm text-success">{info}</p>}
          <button className="btn btn-primary w-full !py-4" disabled={busy}>
            {busy ? <Spinner size={18} /> : mode === 'register' ? 'Account erstellen' : 'Anmelden'}
          </button>
        </form>
        <button className="mt-5 text-sm text-mute" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'Noch kein Account? Registrieren' : 'Schon dabei? Anmelden'}
        </button>
        <button className="mt-3 text-sm text-mute" onClick={() => leaveMode()}>
          Zurück
        </button>
      </div>
    </div>
  )
}
