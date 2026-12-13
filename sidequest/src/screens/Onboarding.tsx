import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { myAssignment, unlockProgressOf, useGame, useSnap } from '../lib/store'
import { CharacterCreator, randomAvatar } from '../components/CharacterCreator'
import { randomLook, type Look } from '../game/look'
import { Icon } from '../components/Icon'
import { MissionGlyph, Rewards } from '../components/ui'
import { INTERESTS } from '../game/config'
import { SunsetScene } from './Boot'
import { DEMO_BOT_CODE } from '../lib/backend/demo'
import { inviteLink } from './Crew'
import type { AvatarConfig } from '../lib/types'
import { sfx } from '../lib/sfx'

const STEPS = ['intro', 'name', 'character', 'interests', 'goals', 'invite', 'tutorial'] as const
type Step = (typeof STEPS)[number]
export const TUTORIAL_TITLE = 'Tutorial: Willkommen in deiner Welt'

const GOAL_SUGGESTIONS: Record<string, string> = {
  fitness: 'Fitter werden',
  travel: 'Neue Orte entdecken',
  relationship: 'Mehr gemeinsame Zeit',
  nutrition: 'Gesünder essen',
  productivity: 'Mein Projekt voranbringen',
  relax: 'Mehr Ruhe finden',
  adventure: 'Öfter Neues ausprobieren',
  creativity: 'Kreativ bleiben',
  growth: 'Jeden Tag etwas lernen',
}
const GOAL_SKILL: Record<string, string> = {
  fitness: 'fitness',
  travel: 'exploration',
  relationship: 'social',
  nutrition: 'discipline',
  productivity: 'discipline',
  relax: 'mental',
  adventure: 'exploration',
  creativity: 'creativity',
  growth: 'knowledge',
}

export function Onboarding() {
  const s = useSnap()
  const { act, mode, toast } = useGame()
  const hasTutorial = s.missions.some((m) => m.title === TUTORIAL_TITLE && m.creatorId === s.me.id)
  const [step, setStep] = useState<Step>(hasTutorial ? 'tutorial' : 'intro')
  const [name, setName] = useState(s.me.playerName.startsWith('Player') ? '' : s.me.playerName)
  const [avatar, setAvatar] = useState<AvatarConfig>(() => (s.me.playerName === 'Player' ? { ...randomAvatar(), skin: 'skin-3' } : s.me.avatar))
  const [look, setLook] = useState<Look>(() => (s.me.playerName === 'Player' ? randomLook() : s.me.look))
  const [interests, setInterests] = useState<string[]>(s.me.interests)
  const [goalsNote, setGoalsNote] = useState(s.me.goalsNote)
  const [goals, setGoals] = useState<string[]>([])
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const idx = STEPS.indexOf(step)

  const next = async () => {
    sfx.nav()
    setBusy(true)
    try {
      if (step === 'name') {
        const ok = await act(async (b) => {
          await b.updateProfile({ playerName: name })
          return true
        })
        if (!ok) return
      }
      if (step === 'character') await act((b) => b.updateProfile({ avatar, look }))
      if (step === 'interests') await act((b) => b.updateProfile({ interests }))
      if (step === 'goals') {
        await act(async (b) => {
          await b.updateProfile({ goalsNote })
          for (const g of goals) {
            const key = Object.keys(GOAL_SUGGESTIONS).find((k) => GOAL_SUGGESTIONS[k] === g)
            await b.createGoal(g, '', key ? GOAL_SKILL[key] : null)
          }
        })
      }
      if (step === 'invite' && !hasTutorial) {
        await act(async (b) => {
          const missionId = await b.createMission({
            title: TUTORIAL_TITLE,
            description: 'Deine erste Mission. Hake die Schritte ab und schließe sie ab – so funktioniert jede Mission in SIDEQUEST.',
            type: 'story',
            difficulty: 'easy',
            skills: ['discipline', 'exploration'],
            recipientIds: [s.me.id],
            completionMethod: 'checklist',
            objectives: ['Charakter erstellt', 'Interessen gewählt', 'Bereit für die offene Welt'],
          })
          // what the player just did in the onboarding is already done – tick it off for real
          const fresh = await b.load()
          const m = fresh.missions.find((x) => x.id === missionId)
          const a = m?.assignments.find((x) => x.assigneeId === fresh.me.id)
          if (m && a) for (const o of m.objectives.slice(0, 2)) await b.toggleObjective(a.id, o.id, true)
        })
      }
      setStep(STEPS[Math.min(idx + 1, STEPS.length - 1)])
    } finally {
      setBusy(false)
    }
  }

  const canNext = step !== 'name' || name.trim().length >= 2

  return (
    <div className="fixed inset-0 overflow-hidden bg-midnight">
      {step === 'intro' && (
        <>
          <SunsetScene />
          <div className="absolute inset-0 bg-linear-to-t from-midnight from-25% via-midnight/70 via-55% to-transparent" />
        </>
      )}
      <div className="relative mx-auto flex h-full max-w-lg flex-col">
        {step !== 'intro' && (
          <div className="flex items-center gap-1.5 px-6 pt-[calc(var(--safe-top)+18px)]">
            {STEPS.slice(1).map((st, i) => (
              <div key={st} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full bg-pink" initial={false} animate={{ width: i < idx ? '100%' : '0%' }} />
              </div>
            ))}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-4">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }}>
              {step === 'intro' && (
                <div className="flex min-h-[70dvh] flex-col justify-end pb-6 text-center">
                  <motion.p className="label !text-sunset" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
                    {mode === 'demo' ? 'Demo-Modus' : 'Account erstellt'}
                  </motion.p>
                  <motion.h1 className="display mt-3 text-6xl leading-[0.9]" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
                    Ab heute bist du die Hauptfigur.
                  </motion.h1>
                  <motion.p className="mt-4 text-mute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
                    Missionen statt To-dos. Eine Crew statt Erinnerungen. Deine Stadt als offene Welt.
                  </motion.p>
                </div>
              )}
              {step === 'name' && (
                <Stage kicker="Schritt 1" title="Wie heißt dein Charakter?">
                  <input className="field !py-4 !text-center font-display !text-4xl tracking-wide uppercase" autoFocus value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder="Spielername" aria-label="Spielername" />
                  <p className="mt-3 text-center text-sm text-mute">Nur für deine Crew sichtbar. 2–24 Zeichen.</p>
                </Stage>
              )}
              {step === 'character' && (
                <Stage kicker="Schritt 2" title="Dein Look">
                  <CharacterCreator
                    value={avatar}
                    onChange={setAvatar}
                    look={look}
                    onLookChange={setLook}
                    owned={new Set(s.ownedItems)}
                    progress={unlockProgressOf(s)}
                    photoUrl={s.me.avatarUrl}
                    onPhoto={(f) => act((b) => b.uploadAvatar(f))}
                    onRemovePhoto={() => act((b) => b.removeAvatar())}
                  />
                </Stage>
              )}
              {step === 'interests' && (
                <Stage kicker="Schritt 3" title="Was treibt dich an?">
                  <div className="grid grid-cols-2 gap-2">
                    {INTERESTS.map((i) => {
                      const on = interests.includes(i.key)
                      return (
                        <button
                          key={i.key}
                          aria-pressed={on}
                          onClick={() => {
                            sfx.tap()
                            setInterests(on ? interests.filter((x) => x !== i.key) : [...interests, i.key])
                          }}
                          className={`rounded-2xl border px-4 py-4 text-left font-semibold transition ${on ? 'border-pink bg-pink/15' : 'border-white/10 bg-white/[.03]'}`}
                        >
                          {i.label}
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-3 text-sm text-mute">Jederzeit im Profil änderbar.</p>
                </Stage>
              )}
              {step === 'goals' && (
                <Stage kicker="Schritt 4" title="Deine Ziele">
                  <div className="flex flex-wrap gap-2">
                    {(interests.length ? interests : Object.keys(GOAL_SUGGESTIONS)).map((k) => {
                      const g = GOAL_SUGGESTIONS[k]
                      return (
                        <button key={k} className="chip" aria-pressed={goals.includes(g)} onClick={() => setGoals(goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g])}>
                          {g}
                        </button>
                      )
                    })}
                  </div>
                  <textarea className="field mt-4 min-h-28" value={goalsNote} onChange={(e) => setGoalsNote(e.target.value)} placeholder="Was willst du in nächster Zeit erleben oder schaffen? (optional)" maxLength={500} />
                </Stage>
              )}
              {step === 'invite' && (
                <Stage kicker="Schritt 5 · optional" title="Spiel nicht allein">
                  <div className="panel rounded-[24px] p-5 text-center">
                    <div className="label">Dein Crew-Code</div>
                    <div className="display mt-1 text-5xl tracking-[0.2em] text-glow">{s.me.inviteCode}</div>
                    <button
                      className="btn btn-ghost mt-4 w-full"
                      onClick={async () => {
                        const url = inviteLink(s.me.inviteCode)
                        if (navigator.share) await navigator.share({ title: 'SIDEQUEST', text: `Mein Crew-Code: ${s.me.inviteCode}`, url }).catch(() => undefined)
                        else {
                          await navigator.clipboard?.writeText(url)
                          toast({ title: 'Link kopiert', tone: 'success' })
                        }
                      }}
                    >
                      <Icon name="share" size={18} /> Einladung teilen
                    </button>
                  </div>
                  <form
                    className="mt-4 flex gap-2"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      const r = await act((b) => b.requestConnection(code, mode === 'demo' ? 'partner' : 'friend'))
                      if (r) {
                        toast({ title: r === 'accepted' ? 'Verbunden!' : 'Anfrage gesendet', tone: 'success' })
                        setCode('')
                      }
                    }}
                  >
                    <input className="field font-display !text-xl tracking-[0.25em] uppercase" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="Code" aria-label="Code eines anderen Spielers" />
                    <button className="btn btn-violet !px-4" disabled={code.length < 6}>
                      Senden
                    </button>
                  </form>
                  {mode === 'demo' && (
                    <p className="mt-3 text-sm text-gold">
                      Demo: Gib <b>{DEMO_BOT_CODE}</b> ein, um dich mit Nova zu verbinden.
                    </p>
                  )}
                </Stage>
              )}
              {step === 'tutorial' && <Tutorial />}
            </motion.div>
          </AnimatePresence>
        </div>
        {step !== 'tutorial' && (
          <div className="flex gap-3 px-6 pt-2 pb-[calc(var(--safe-bottom)+18px)]">
            {idx > 1 && (
              <button className="btn btn-ghost" onClick={() => setStep(STEPS[idx - 1])} aria-label="Zurück">
                <Icon name="back" size={18} />
              </button>
            )}
            <button className="btn btn-primary flex-1 !py-4 !text-lg" disabled={!canNext || busy} onClick={next}>
              {step === 'intro' ? 'Los geht’s' : step === 'invite' ? 'Weiter zur ersten Mission' : 'Weiter'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Stage({ kicker, title, children }: { kicker: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label !text-pink">{kicker}</div>
      <h1 className="display mt-2 mb-6 text-5xl leading-[0.92]">{title}</h1>
      {children}
    </div>
  )
}

function Tutorial() {
  const s = useSnap()
  const { act } = useGame()
  const m = s.missions.find((x) => x.title === TUTORIAL_TITLE && x.creatorId === s.me.id)
  const a = m ? myAssignment(m, s.me.id) : undefined
  const finishing = useRef(false)

  // once the tutorial mission is complete (overlay shows), enter the world
  useEffect(() => {
    if (a?.status === 'completed' && !finishing.current) {
      finishing.current = true
      void act((b) => b.updateProfile({ onboarded: true }), { silent: true })
    }
  }, [a?.status, act])

  if (!m || !a) return <p className="text-mute">Mission wird geladen …</p>
  const allDone = m.objectives.every((o) => a.doneObjectives.includes(o.id))
  return (
    <div>
      <div className="label !text-pink">Tutorial</div>
      <h1 className="display mt-2 text-5xl leading-[0.92]">Deine erste Mission</h1>
      <div className="relative mt-6 overflow-hidden rounded-[26px] border border-violet/40 bg-asphalt p-5" style={{ boxShadow: '0 0 40px -12px #A18AFF' }}>
        <div className="flex items-center gap-4">
          <MissionGlyph type="story" />
          <div>
            <div className="label !text-violet">Story Mission</div>
            <div className="display text-2xl leading-tight">{m.title}</div>
          </div>
        </div>
        <p className="mt-3 text-sm text-mute">{m.description}</p>
        <div className="mt-4 space-y-2">
          {m.objectives.map((o) => {
            const done = a.doneObjectives.includes(o.id)
            return (
              <button
                key={o.id}
                aria-pressed={done}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/[.04] px-4 py-3 text-left"
                onClick={() => {
                  sfx.check()
                  void act((b) => b.toggleObjective(a.id, o.id, !done))
                }}
              >
                <span className={`grid h-6 w-6 rotate-45 place-items-center rounded-md border-2 transition ${done ? 'border-success bg-success' : 'border-white/25'}`}>
                  {done && <Icon name="check" size={13} strokeWidth={3.5} className="-rotate-45 text-midnight" />}
                </span>
                <span className={done ? 'text-mute line-through' : ''}>{o.title}</span>
              </button>
            )
          })}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="label">Belohnung</span>
          <Rewards xp={m.rewardXp} credits={m.rewardCredits} compact />
        </div>
      </div>
      <button
        className="btn btn-primary mt-6 w-full !py-4 !text-lg"
        disabled={!allDone || a.status === 'completed'}
        onClick={() => act((b) => b.submitCompletion(a.id, {}))}
      >
        {allDone ? 'Mission abschließen' : 'Hake alle Schritte ab'}
      </button>
    </div>
  )
}
