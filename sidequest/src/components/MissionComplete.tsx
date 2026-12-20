import { useEffect, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useGame } from '../lib/store'
import { levelProgress, rankForLevel, duoRankForLevel } from '../game/rules'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { sfx } from '../lib/sfx'
import { prefs } from '../lib/prefs'
import { streak } from '../game/streak'
import type { RewardResult } from '../lib/types'

function Counter({ to, delay, className }: { to: number; delay: number; className?: string }) {
  const v = useMotionValue(0)
  const text = useTransform(v, (x) => Math.round(x).toLocaleString('de-DE'))
  useEffect(() => {
    const c = animate(v, to, { duration: 1.1, delay, ease: [0.2, 0.8, 0.2, 1] })
    return () => c.stop()
  }, [to, delay, v])
  return <motion.span className={className}>{text}</motion.span>
}

export function MissionCompleteLayer() {
  const { rewards, popReward } = useGame()
  const current = rewards[0]
  return <AnimatePresence mode="wait">{current && <Overlay key={JSON.stringify(current) + rewards.length} r={current} onDone={popReward} />}</AnimatePresence>
}

function Overlay({ r, onDone }: { r: RewardResult; onDone(): void }) {
  const { snap, backend } = useGame()
  const cfg = backend?.config
  const leveled = r.levelAfter > r.levelBefore
  const duoUp = r.duoLevelAfter != null && r.duoLevelBefore != null && r.duoLevelAfter > r.duoLevelBefore
  const [stage, setStage] = useState<'complete' | 'level'>('complete')
  const [canClose, setCanClose] = useState(false)
  const creator = r.creatorId && snap?.profiles[r.creatorId] && r.creatorId !== snap.me.id ? snap.profiles[r.creatorId] : null
  const before = levelProgress(Math.max(0, r.xpTotal - r.xp), cfg)
  const after = levelProgress(r.xpTotal, cfg)
  // shown only once the snapshot already counts today: never a number the data does not back
  const st = snap ? streak(snap) : null

  useEffect(() => {
    sfx.complete()
    const short = prefs().celebration === 'short'
    const t1 = window.setTimeout(() => setCanClose(true), short ? 400 : 1300)
    let t2: number | undefined
    let t3: number | undefined
    if (leveled) {
      t2 = window.setTimeout(() => {
        setStage('level')
        sfx.levelUp()
      }, short ? 1500 : 2600)
    }
    // short celebration: the overlay closes by itself
    if (short) t3 = window.setTimeout(onDone, leveled ? 3400 : 2000)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
    }
    // onDone is stable for one overlay
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leveled])

  const close = () => {
    if (!canClose) return
    if (leveled && stage === 'complete') {
      setStage('level')
      sfx.levelUp()
      return
    }
    onDone()
  }

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-midnight/95 px-6 text-center select-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="Mission Complete"
    >
      {/* sunset band */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 top-1/2 h-[46vh] -translate-y-1/2"
        style={{ background: 'linear-gradient(180deg, transparent, rgb(255 173 118 / .25) 35%, rgb(244 152 195 / .3) 60%, transparent)' }}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.7, ease: [0.2, 0.9, 0.2, 1] }}
      />
      <motion.div
        className="pointer-events-none absolute top-1/2 h-[2px] w-[140vw] -translate-y-1/2 bg-gradient-to-r from-transparent via-pink to-transparent"
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{ duration: 1.1, ease: 'easeOut' }}
      />
      {/* letterbox */}
      <motion.div className="absolute inset-x-0 top-0 h-[9vh] bg-black" initial={{ y: '-100%' }} animate={{ y: 0 }} transition={{ duration: 0.5 }} />
      <motion.div className="absolute inset-x-0 bottom-0 h-[9vh] bg-black" initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ duration: 0.5 }} />

      <AnimatePresence mode="wait">
        {stage === 'complete' ? (
          <motion.div key="c" className="relative w-full max-w-md" exit={{ opacity: 0, scale: 1.08, filter: 'blur(6px)' }}>
            <motion.div className="label !text-sunset" initial={{ opacity: 0, letterSpacing: '0.8em' }} animate={{ opacity: 1, letterSpacing: '0.3em' }} transition={{ delay: 0.25, duration: 0.8 }}>
              {r.title}
            </motion.div>
            <motion.h1
              className="display sunset-text mt-3 text-[clamp(3.4rem,17vw,6.5rem)] leading-[0.85]"
              initial={{ scale: 2.2, opacity: 0, skewX: -8 }}
              animate={{ scale: 1, opacity: 1, skewX: -4 }}
              transition={{ delay: 0.15, type: 'spring', damping: 14, stiffness: 160 }}
              style={{ filter: 'drop-shadow(0 0 28px rgb(244 152 195 / .55))' }}
            >
              Mission
              <br />
              Complete
            </motion.h1>

            <motion.div className="mt-8 flex items-end justify-center gap-6" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
              <Reward icon="xp" color="text-gold" label="XP">
                +<Counter to={r.xp} delay={0.8} />
              </Reward>
              <Reward icon="coin" color="text-sunset" label="Credits">
                +<Counter to={r.credits} delay={0.95} />
              </Reward>
              {r.bond > 0 && (
                <Reward icon="bond" color="text-pink" label="Respekt">
                  +<Counter to={r.bond} delay={1.1} />
                </Reward>
              )}
            </motion.div>
            {r.capped && <p className="mt-3 text-xs text-mute">Tageslimit erreicht – der Abschluss zählt trotzdem.</p>}

            <motion.div className="mx-auto mt-7 max-w-xs" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
              <div className="flex justify-between font-cond text-xs font-bold tracking-wider text-mute uppercase">
                <span>Level {after.level}</span>
                <span>
                  {after.into}/{after.need}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gold"
                  style={{ boxShadow: '0 0 12px var(--color-gold)' }}
                  initial={{ width: `${leveled ? 0 : (before.into / before.need) * 100}%` }}
                  animate={{ width: `${(after.into / after.need) * 100}%` }}
                  transition={{ delay: 1.1, duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
                />
              </div>
            </motion.div>

            {st?.today && st.days >= 2 && (
              <motion.div className="mt-5 inline-flex items-center gap-2 rounded-full bg-sunset/15 px-4 py-2 font-cond font-bold tracking-wider text-sunset uppercase" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.4 }}>
                <Icon name="flame" size={16} /> Serie · {st.days} Tage am Stück
              </motion.div>
            )}
            {duoUp && (
              <motion.div className="mt-5 inline-flex items-center gap-2 rounded-full bg-pink/15 px-4 py-2 font-cond font-bold tracking-wider text-pink uppercase" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.6 }}>
                <Icon name="bond" size={16} /> Duo Level {r.duoLevelAfter} · {duoRankForLevel(r.duoLevelAfter!, cfg)}
              </motion.div>
            )}

            {(creator || r.creatorNote) && (
              <motion.div className="mx-auto mt-7 flex max-w-xs items-end gap-2 text-left" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.5 }}>
                {creator && <Avatar profile={creator} size={34} />}
                <div className="rounded-[18px] rounded-bl-md bg-asphalt-2 px-3.5 py-2 text-sm">
                  {creator && <div className="label !text-[0.6rem] !text-pink">{creator.playerName}</div>}
                  {r.creatorNote ?? 'Mission erfüllt. Respekt! 🔥'}
                </div>
              </motion.div>
            )}
          </motion.div>
        ) : (
          <motion.div key="l" className="relative" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 12 }}>
            <motion.div className="absolute top-1/2 left-1/2 -z-10 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/25 blur-3xl" animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2.4 }} />
            <div className="label !text-gold">Level-Aufstieg</div>
            <div className="display mt-2 text-[9rem] leading-none text-gold" style={{ textShadow: '0 0 40px rgb(242 206 131 / .7)' }}>
              {r.levelAfter}
            </div>
            <div className="display mt-2 text-3xl">{rankForLevel(r.levelAfter, cfg)}</div>
            {rankForLevel(r.levelAfter, cfg) !== rankForLevel(r.levelBefore, cfg) && <div className="label mt-2 !text-pink">Neuer Titel freigeschaltet</div>}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div className="label absolute bottom-[12vh] !text-mute" initial={{ opacity: 0 }} animate={{ opacity: canClose ? 1 : 0 }}>
        Tippen zum Fortfahren
      </motion.div>
    </motion.div>
  )
}

function Reward({ icon, color, label, children }: { icon: string; color: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center">
      <Icon name={icon} size={22} className={color} strokeWidth={2.2} />
      <div className={`display mt-1 text-4xl ${color}`}>{children}</div>
      <div className="label !text-[0.62rem]">{label}</div>
    </div>
  )
}
