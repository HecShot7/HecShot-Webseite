import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { back, navigate } from '../lib/router'
import { Icon } from '../components/Icon'
import { DifficultyPips, METHOD_LABEL, Rewards, Sheet } from '../components/ui'
import { ACTIVITIES, BOARD, BOARD_CATS, SPOT, type Activity, type BoardCat } from '../game/activities'
import { DIFFICULTY_LABEL, SKILL_LABEL } from '../game/config'
import { baseRewards, difficultyIndex } from '../game/rules'
import type { CompletionMethod } from '../lib/types'
import { sfx } from '../lib/sfx'
import { prefs } from '../lib/prefs'

export interface BoardPlace {
  lat: number
  lng: number
  name: string
}

const minutesLabel = (m?: number) => (!m ? null : m < 60 ? `${m} Min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} Min` : `${m / 60} h`)

/** link into the mission editor, pre-filled with an activity (and a place) */
export const activityLink = (a: Activity, place?: BoardPlace | null) =>
  `new?tpl=${a.id}` + (place ? `&lat=${place.lat}&lng=${place.lng}&place=${encodeURIComponent(place.name)}` : '')

export function Board({ cat }: { cat?: string }) {
  const [filter, setFilter] = useState<BoardCat | 'all'>((BOARD_CATS as string[]).includes(cat ?? '') ? (cat as BoardCat) : 'all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Activity | null>(null)
  const [who, setWho] = useState<'all' | 'solo' | 'duo'>(() => (prefs().boardSolo ? 'solo' : 'all'))

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return ACTIVITIES.filter(
      (a) =>
        (filter === 'all' || a.cat === filter) &&
        (who === 'all' || (who === 'duo' ? a.who === 'duo' || a.type === 'coop' : a.who !== 'duo')) &&
        (!needle || a.title.toLowerCase().includes(needle) || a.desc.toLowerCase().includes(needle)),
    )
  }, [filter, q, who])

  const grouped = filter === 'all' && !q.trim() ? BOARD_CATS.map((c) => [c, list.filter((a) => a.cat === c)] as const).filter(([, l]) => l.length) : null

  const random = () => {
    sfx.open()
    const pool = list.length ? list : ACTIVITIES
    setOpen(pool[Math.floor(Math.random() * pool.length)])
  }

  return (
    <div className="haze min-h-dvh">
      <div className="mx-auto max-w-xl px-5 pt-[calc(var(--safe-top)+14px)] pb-20">
        <div className="flex items-center justify-between gap-3">
          <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('quests')} aria-label="Zurück">
            <Icon name="back" />
          </button>
          <button className="btn btn-primary !px-4 !py-3" onClick={random}>
            <Icon name="dice" size={18} strokeWidth={2.4} /> Zufallsauftrag
          </button>
        </div>
        <div className="label mt-5 !text-gold">Auftragsbrett</div>
        <h1 className="display mt-1 text-[2.9rem] leading-[0.92]">{ACTIVITIES.length} Aufträge warten.</h1>
        <p className="mt-3 text-mute">Nimm einen selbst an oder schick ihn deiner Crew. Alles lässt sich vorher anpassen.</p>

        <label className="mt-5 flex items-center gap-2 rounded-2xl bg-white/5 px-4 py-3">
          <Icon name="search" size={18} className="text-mute" />
          <input className="w-full bg-transparent outline-none placeholder:text-mute" placeholder="Suchen: Kaffee, Park, Kochen …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Aufträge durchsuchen" />
        </label>

        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="toolbar" aria-label="Kategorien">
          <button className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            Alle
          </button>
          {BOARD_CATS.map((c) => (
            <button key={c} className="chip shrink-0" aria-pressed={filter === c} onClick={() => setFilter(filter === c ? 'all' : c)}>
              <Icon name={BOARD[c].icon} size={13} style={{ color: BOARD[c].color }} /> {BOARD[c].label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Für wen">
          {(
            [
              ['all', 'Für alle'],
              ['solo', 'Allein machbar'],
              ['duo', 'Mit Crew'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} role="radio" aria-checked={who === v} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${who === v ? 'bg-white/15 text-ink' : 'text-mute'}`} onClick={() => setWho(v)}>
              {l}
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-8">
          {grouped ? (
            grouped.map(([c, l]) => (
              <section key={c}>
                <div className="mb-3 flex items-end justify-between gap-3 px-1">
                  <div>
                    <h2 className="display text-2xl" style={{ color: BOARD[c].color }}>
                      {BOARD[c].label}
                    </h2>
                    <p className="text-xs text-mute">{BOARD[c].blurb}</p>
                  </div>
                  <button className="label shrink-0 !text-mute" onClick={() => setFilter(c)}>
                    Alle {l.length}
                  </button>
                </div>
                <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1">
                  {l.map((a) => (
                    <ActivityCard key={a.id} a={a} onOpen={() => setOpen(a)} wide />
                  ))}
                </div>
              </section>
            ))
          ) : list.length ? (
            <div className="grid grid-cols-2 gap-3">
              {list.map((a) => (
                <ActivityCard key={a.id} a={a} onOpen={() => setOpen(a)} />
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-mute">Nichts gefunden. Erstell dir einfach selbst eine Mission.</p>
          )}
        </div>
      </div>
      <ActivitySheet activity={open} onClose={() => setOpen(null)} />
    </div>
  )
}

function ActivityCard({ a, onOpen, wide }: { a: Activity; onOpen(): void; wide?: boolean }) {
  const c = BOARD[a.cat]
  return (
    <button onClick={onOpen} className={`panel relative flex snap-start flex-col overflow-hidden rounded-[20px] p-3.5 text-left ${wide ? 'w-[15.5rem] shrink-0' : ''}`}>
      <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-25 blur-2xl" style={{ background: c.color }} />
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-xl" style={{ background: `${c.color}22`, color: c.color }}>
          <Icon name={a.spot ? SPOT[a.spot].icon : c.icon} size={17} />
        </span>
        <DifficultyPips d={a.difficulty} />
      </div>
      <div className="mt-2.5 line-clamp-2 min-h-[2.6em] font-semibold leading-tight">{a.title}</div>
      <div className="mt-1 line-clamp-2 text-xs text-mute">{a.desc}</div>
      <div className="mt-auto flex flex-wrap gap-x-2 gap-y-1 pt-2.5 font-cond text-xs font-bold tracking-wide text-mute uppercase">
        {a.who === 'duo' && <span className="text-pink">Zu zweit</span>}
        {a.spot && <span style={{ color: SPOT[a.spot].color }}>{SPOT[a.spot].label}</span>}
        {minutesLabel(a.minutes) && <span>{minutesLabel(a.minutes)}</span>}
      </div>
    </button>
  )
}

/** Detail sheet for a board activity: start it yourself or hand it to the editor to send it. */
export function ActivitySheet({ activity: a, place, onClose }: { activity: Activity | null; place?: BoardPlace | null; onClose(): void }) {
  const s = useSnap()
  const { act, backend } = useGame()
  const [busy, setBusy] = useState(false)
  const cfg = backend?.config
  const maxSelf = cfg?.caps.maxSelfDifficulty ?? 'hard'

  const start = async () => {
    if (!a) return
    const difficulty = difficultyIndex(a.difficulty) > difficultyIndex(maxSelf) ? maxSelf : a.difficulty
    let method: CompletionMethod = a.method
    if (method === 'creator' || method === 'joint') method = 'self'
    if (method === 'gps' && !place) method = 'self'
    setBusy(true)
    const id = await act((b) =>
      b.createMission({
        title: a.title,
        description: a.desc,
        type: a.type === 'relationship' || a.type === 'coop' ? 'personal' : a.type,
        difficulty,
        skills: a.skills,
        recipientIds: [s.me.id],
        completionMethod: method,
        objectives: method === 'checklist' ? a.objectives : [],
        valueTarget: method === 'value' ? a.value?.target : null,
        valueUnit: method === 'value' ? a.value?.unit : null,
        lat: place?.lat ?? null,
        lng: place?.lng ?? null,
        placeName: place?.name ?? null,
        radiusM: place ? 150 : null,
        estMinutes: a.minutes ?? null,
      }),
    )
    setBusy(false)
    if (!id) return
    sfx.mission()
    onClose()
    navigate(`mission/${id}`)
  }

  const selfDiff = a && difficultyIndex(a.difficulty) > difficultyIndex(maxSelf) ? maxSelf : a?.difficulty
  const solo = a && selfDiff ? baseRewards(selfDiff, { withBond: false }, cfg) : null
  const crew = a ? baseRewards(a.difficulty, { withBond: true, coop: a.type === 'coop' || a.method === 'joint' }, cfg) : null

  return (
    <Sheet open={!!a} onClose={onClose}>
      <AnimatePresence mode="wait">
        {a && (
          <motion.div key={a.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            <div className="label" style={{ color: BOARD[a.cat].color }}>
              {BOARD[a.cat].label}
              {a.who === 'duo' && ' · zu zweit'}
            </div>
            <h2 className="display mt-1 text-[2.1rem] leading-[0.95]">{a.title}</h2>
            <p className="mt-2 text-[0.95rem]">{a.desc}</p>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1.5">
                <DifficultyPips d={a.difficulty} /> {DIFFICULTY_LABEL[a.difficulty]}
              </span>
              {minutesLabel(a.minutes) && (
                <span className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1.5">
                  <Icon name="clock" size={13} /> {minutesLabel(a.minutes)}
                </span>
              )}
              <span className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1.5">
                <Icon name={METHOD_LABEL[a.method].icon} size={13} /> {METHOD_LABEL[a.method].label}
              </span>
              {a.skills.map((k) => (
                <span key={k} className="rounded-full bg-violet/15 px-2.5 py-1.5 text-violet">
                  {SKILL_LABEL[k]}
                </span>
              ))}
            </div>

            {a.value && (
              <p className="mt-3 font-cond text-lg font-bold text-gold">
                Ziel: {a.value.target.toLocaleString('de-DE')} {a.value.unit}
              </p>
            )}
            {a.objectives && (
              <ul className="mt-3 space-y-1.5">
                {a.objectives.map((o) => (
                  <li key={o} className="flex items-center gap-2 text-sm">
                    <span className="h-2 w-2 rotate-45 rounded-[2px] bg-pink" /> {o}
                  </li>
                ))}
              </ul>
            )}
            {(place || a.spot) && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-mute">
                <Icon name="pin" size={15} />
                {place ? `${place.name} · GPS-Check-in vor Ort` : `Passt zu: ${SPOT[a.spot!].label} – such dir einen auf der Karte`}
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-black/25 p-3">
              <div>
                <div className="label !text-[0.62rem]">Allein</div>
                {solo && <Rewards xp={solo.xp} credits={solo.credits} compact />}
              </div>
              <div>
                <div className="label !text-[0.62rem]">Mit Crew</div>
                {crew && <Rewards xp={crew.xp} credits={crew.credits} bond={crew.bond} compact />}
              </div>
            </div>
            {selfDiff !== a.difficulty && <p className="mt-2 text-xs text-mute">Allein höchstens „{DIFFICULTY_LABEL[maxSelf]}“ – das große XP gibt es, wenn die Crew bestätigt.</p>}

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className={`btn ${a.who === 'duo' ? 'btn-ghost' : 'btn-primary'}`} disabled={busy} onClick={start}>
                <Icon name="play" size={18} /> Selbst starten
              </button>
              <button
                className={`btn ${a.who === 'duo' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => {
                  onClose()
                  navigate(activityLink(a, place))
                }}
              >
                <Icon name="send" size={18} /> An Crew
              </button>
            </div>
            <button
              className="mt-2 w-full py-2 text-center text-sm text-mute underline-offset-4 hover:underline"
              onClick={() => {
                onClose()
                navigate(activityLink(a, place) + '&self=1')
              }}
            >
              Erst anpassen
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  )
}
