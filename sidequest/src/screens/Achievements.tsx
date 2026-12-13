import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { back } from '../lib/router'
import { Icon } from '../components/Icon'
import { Bar } from '../components/ui'
import { dateTime } from '../lib/format'
import { ACHIEVEMENT, ACHIEVEMENTS, METRIC_LABEL, METRICS, progressOf, TIER_COLOR, TIER_LABEL, type Achievement, type AchievementStats } from '../game/achievements'

export function Achievements() {
  const s = useSnap()
  const { act } = useGame()
  const earned = useMemo(() => new Map(s.achievements.map((a) => [a.id, a.unlockedAt])), [s.achievements])
  const [only, setOnly] = useState<'all' | 'open' | 'done'>('all')
  const titles = ACHIEVEMENTS.filter((a) => a.title && earned.has(a.id))
  const wear = (id: string | null) => act((b) => b.updateProfile({ title: id }), { success: id ? `Titel „${ACHIEVEMENT[id].title}“ angelegt` : 'Titel abgelegt' })

  return (
    <motion.div className="fixed inset-0 z-30 overflow-y-auto bg-midnight" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
      <div className="haze min-h-full">
        <div className="mx-auto max-w-xl px-5 pt-[calc(var(--safe-top)+14px)] pb-24">
          <div className="flex items-center gap-3">
            <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('player')} aria-label="Zurück">
              <Icon name="back" />
            </button>
            <div>
              <div className="label !text-pink">Player</div>
              <h1 className="display text-4xl leading-none">Erfolge</h1>
            </div>
          </div>

          <div className="panel mt-5 rounded-[24px] p-4">
            <div className="flex items-baseline justify-between">
              <span className="display text-3xl">
                {earned.size}
                <span className="text-mute"> / {ACHIEVEMENTS.length}</span>
              </span>
              <span className="font-cond text-sm font-semibold text-gold">{titles.length} Titel freigeschaltet</span>
            </div>
            <Bar value={earned.size / ACHIEVEMENTS.length} className="mt-2" height={8} />
            <p className="mt-2 text-xs text-mute">Erfolge vergibt der Server automatisch aus deinem echten Spielfortschritt – jeder genau einmal, mit einmaliger Credits-Belohnung.</p>
          </div>

          <section className="mt-6">
            <h2 className="label mb-2 px-1">Titel tragen</h2>
            {titles.length === 0 ? (
              <p className="panel rounded-[20px] p-4 text-sm text-mute">Noch kein Titel. Erfolge mit <Icon name="star" size={12} className="inline text-gold" /> schalten einen Titel frei, der unter deinem Namen steht – auch für deine Crew sichtbar.</p>
            ) : (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Titel">
                <button className="chip" role="radio" aria-checked={!s.me.title} aria-pressed={!s.me.title} onClick={() => wear(null)}>
                  Kein Titel
                </button>
                {titles.map((a) => (
                  <button key={a.id} className="chip" role="radio" aria-checked={s.me.title === a.id} aria-pressed={s.me.title === a.id} onClick={() => wear(a.id)} style={{ color: TIER_COLOR[a.tier] }}>
                    <Icon name="star" size={12} /> {a.title}
                  </button>
                ))}
              </div>
            )}
          </section>

          <div className="mt-6 flex gap-1.5" role="toolbar" aria-label="Filter">
            {(['all', 'open', 'done'] as const).map((k) => (
              <button key={k} className="chip" aria-pressed={only === k} onClick={() => setOnly(k)}>
                {k === 'all' ? 'Alle' : k === 'open' ? 'Offen' : 'Geschafft'}
              </button>
            ))}
          </div>

          {METRICS.map((metric) => {
            const list = ACHIEVEMENTS.filter((a) => a.metric === metric && (only === 'all' || (only === 'done') === earned.has(a.id)))
            if (!list.length) return null
            return (
              <section key={metric} className="mt-6">
                <h2 className="label mb-2 flex justify-between px-1">
                  <span>{METRIC_LABEL[metric]}</span>
                  <span className="text-mute">{s.achievementStats[metric] ?? 0}</span>
                </h2>
                <div className="space-y-2">
                  {list.map((a) => (
                    <AchievementCard key={a.id} a={a} stats={s.achievementStats} unlockedAt={earned.get(a.id) ?? null} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </motion.div>
  )
}

export function Badge({ a, done, size = 52 }: { a: Achievement; done: boolean; size?: number }) {
  const c = TIER_COLOR[a.tier]
  return (
    <div
      className="grid shrink-0 place-items-center rotate-45 rounded-[14px] border-2"
      style={{
        width: size * 0.78,
        height: size * 0.78,
        margin: size * 0.11,
        borderColor: done ? c : 'rgb(255 255 255 / .12)',
        background: done ? `linear-gradient(135deg, ${c}40, ${c}10)` : 'rgb(255 255 255 / .03)',
        boxShadow: done ? `0 0 18px ${c}55` : 'none',
      }}
    >
      <Icon name={done ? a.icon : 'lock'} size={size * 0.4} className="-rotate-45" style={{ color: done ? c : 'rgb(255 255 255 / .35)' }} />
    </div>
  )
}

function AchievementCard({ a, stats, unlockedAt }: { a: Achievement; stats: AchievementStats; unlockedAt: string | null }) {
  const done = !!unlockedAt
  const p = progressOf(a, stats)
  return (
    <div className={`panel flex items-center gap-3 rounded-[20px] p-3 ${done ? '' : 'opacity-85'}`} data-achievement={a.id} data-done={done}>
      <Badge a={a} done={done} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-semibold">{a.name}</span>
          <span className="label !text-[0.55rem]" style={{ color: TIER_COLOR[a.tier] }}>
            {TIER_LABEL[a.tier]}
          </span>
        </div>
        <div className="text-xs text-mute">{a.description}</div>
        {done ? (
          <div className="mt-1 text-xs text-success">Freigeschaltet · {dateTime(unlockedAt!)}</div>
        ) : (
          <div className="mt-1.5 flex items-center gap-2">
            <Bar value={p.ratio} color={TIER_COLOR[a.tier]} className="flex-1" />
            <span className="font-cond text-xs font-semibold text-mute">
              {p.have}/{p.goal}
            </span>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-right">
        <span className="font-cond text-sm font-bold text-sunset">+{a.credits}</span>
        {a.title && (
          <span className="flex items-center gap-1 text-[0.65rem] text-gold">
            <Icon name="star" size={10} /> {a.title}
          </span>
        )}
      </div>
    </div>
  )
}
