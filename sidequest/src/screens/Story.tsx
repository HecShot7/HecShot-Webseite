import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { back, navigate } from '../lib/router'
import { JunoFace } from '../components/StoryPill'
import { Icon } from '../components/Icon'
import { Bar } from '../components/ui'
import { sfx } from '../lib/sfx'
import { num } from '../lib/format'
import { ACTS, actReady, CONTACT, currentAct, goalDone, type StoryAct } from '../game/story'

function Bubble({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} className="max-w-[86%] rounded-2xl rounded-tl-md bg-asphalt px-4 py-2.5 text-[15px] leading-snug">
      {text}
    </motion.div>
  )
}

export function Story() {
  const s = useSnap()
  const { act, toast } = useGame()
  const cur = currentAct(s.story)
  const [open, setOpen] = useState<number | null>(null)
  const [claiming, setClaiming] = useState(false)
  const [justClosed, setJustClosed] = useState<StoryAct | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const ready = cur ? actReady(cur, s.achievementStats) : false

  useEffect(() => {
    if (justClosed) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [justClosed])

  const claim = async () => {
    if (!cur) return
    setClaiming(true)
    const r = await act((b) => b.claimStoryAct(cur.n))
    setClaiming(false)
    if (r && !('alreadyClaimed' in r)) {
      sfx.complete()
      setJustClosed(cur)
      toast({ title: `Akt ${cur.n} abgeschlossen · +${r.xp} XP · +${num(r.credits)} Credits`, tone: 'success' })
    }
  }

  return (
    <div className="haze min-h-full">
      <div className="mx-auto max-w-xl px-5 pt-[calc(var(--safe-top)+14px)] pb-24">
        <div className="flex items-center gap-3">
          <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('world')} aria-label="Zurück">
            <Icon name="back" />
          </button>
          <div>
            <div className="label !text-pink">Story</div>
            <h1 className="display text-4xl leading-none">Deine Stadt</h1>
          </div>
        </div>

        {/* act timeline */}
        <ol className="mt-5 flex items-center gap-1.5" aria-label="Akte">
          {ACTS.map((a) => {
            const done = s.story.includes(a.n)
            const now = cur?.n === a.n
            return (
              <li key={a.n} className="flex-1">
                <div className={`h-1.5 rounded-full ${done ? 'bg-gold' : now ? 'bg-pink' : 'bg-white/10'}`} style={done ? { boxShadow: '0 0 8px var(--color-gold)' } : undefined} />
                <div className={`mt-1 font-cond text-[11px] font-bold tracking-wider uppercase ${done ? 'text-gold' : now ? 'text-ink' : 'text-mute'}`}>Akt {a.n}</div>
              </li>
            )
          })}
        </ol>

        {/* contact */}
        <div className="mt-5 flex items-center gap-3">
          <JunoFace size={48} />
          <div>
            <div className="font-display text-xl leading-none">{CONTACT.name}</div>
            <div className="text-xs text-mute">{CONTACT.role} · fiktiver Kontakt</div>
          </div>
        </div>

        {/* earlier acts, collapsed */}
        <div className="mt-4 space-y-2">
          {ACTS.filter((a) => s.story.includes(a.n) && a.n !== justClosed?.n).map((a) => (
            <div key={a.n} className="panel rounded-2xl">
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen(open === a.n ? null : a.n)} aria-expanded={open === a.n}>
                <Icon name="check" size={16} className="text-gold" />
                <span className="flex-1 font-semibold">
                  Akt {a.n} · {a.title}
                </span>
                <span className="text-xs text-mute">{a.theme}</span>
              </button>
              <AnimatePresence initial={false}>
                {open === a.n && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                    <div className="space-y-2 px-4 pb-4">
                      {[...a.intro, ...a.outro].map((t, i) => (
                        <Bubble key={i} text={t} />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {justClosed && (
          <div className="mt-5 space-y-2" aria-live="polite">
            <div className="label !text-gold">Akt {justClosed.n} abgeschlossen</div>
            {justClosed.outro.map((t, i) => (
              <Bubble key={i} text={t} delay={0.3 + i * 0.6} />
            ))}
          </div>
        )}

        {cur ? (
          <section className="mt-6" aria-label={`Akt ${cur.n}`}>
            <div className="panel overflow-hidden rounded-[26px]">
              <div className="bg-gradient-to-br from-pink/25 via-sunset/10 to-violet/20 px-5 pt-5 pb-4">
                <div className="label !text-pink">
                  Akt {cur.n} · {cur.theme}
                </div>
                <h2 className="display mt-1 text-3xl leading-none">{cur.title}</h2>
                <p className="mt-2 text-sm text-mute">{cur.tagline}</p>
              </div>
              <div className="space-y-2 px-5 pt-4">
                {cur.intro.map((t, i) => (
                  <Bubble key={cur.n + ':' + i} text={t} delay={justClosed ? 1.6 + i * 0.5 : i * 0.25} />
                ))}
              </div>
              <ul className="space-y-3 p-5">
                {cur.goals.map((g) => {
                  const have = Math.min(g.goal, s.achievementStats[g.metric] ?? 0)
                  const done = goalDone(g, s.achievementStats)
                  return (
                    <li key={g.metric + g.goal} className="rounded-2xl bg-midnight/60 p-3">
                      <div className="flex items-start gap-3">
                        <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${done ? 'bg-success text-midnight' : 'border border-white/20'}`}>{done && <Icon name="check" size={14} strokeWidth={3} />}</span>
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-semibold ${done ? 'text-mute line-through' : ''}`}>{g.label}</div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <Bar value={have / g.goal} color={done ? 'var(--color-success)' : 'var(--color-pink)'} className="flex-1" />
                            <span className="font-cond text-xs font-bold text-mute">
                              {have}/{g.goal}
                            </span>
                          </div>
                        </div>
                        {!done && (
                          <button className="chip shrink-0 !px-2.5 !py-1 text-xs" onClick={() => navigate(g.route)}>
                            {g.cta}
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-white/5 px-5 py-4">
                <div className="font-cond text-sm font-bold">
                  <span className="text-gold">+{cur.xp} XP</span> · <span className="text-sunset">+{num(cur.credits)} Credits</span>
                </div>
                <button className={`btn ${ready ? 'btn-primary' : 'opacity-50'} !px-5`} disabled={!ready || claiming} onClick={claim}>
                  {ready ? 'Akt abschließen' : 'Noch nicht bereit'}
                </button>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-mute">Fortschritt zählt nur, wenn ihn der Server bestätigt – echte Missionen, echte Check-ins, echte Crew.</p>
          </section>
        ) : (
          <section className="panel mt-6 rounded-[26px] p-6 text-center">
            <Icon name="star" size={32} className="mx-auto text-gold" />
            <h2 className="display mt-2 text-3xl">Story abgeschlossen</h2>
            <p className="mt-2 text-sm text-mute">Alle fünf Akte geschafft. Ab jetzt schreibst du die Geschichte – mit deinem Revier, deiner Crew und deinen eigenen Missionen.</p>
            <button className="btn btn-primary mt-4" onClick={() => navigate('world')}>
              Zum Revier
            </button>
          </section>
        )}
        <div ref={endRef} />
      </div>
    </div>
  )
}
