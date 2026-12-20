import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { myAssignment, pendingConfirmations, useGame, useSnap } from '../lib/store'
import { MissionCard } from '../components/MissionCard'
import { Bar, DifficultyPips, Empty, Header, Rewards, Segmented, Sheet, useConfirm } from '../components/ui'
import { Icon } from '../components/Icon'
import { navigate, useRoute } from '../lib/router'
import { localDate, questState } from '../game/rules'
import { DIFFICULTIES, DIFFICULTY_LABEL, SKILLS, SKILL_LABEL, type Difficulty, type SkillKey } from '../game/config'
import type { QuestFrequency, RecurringQuest } from '../lib/types'
import { sfx } from '../lib/sfx'
import { usePrefs } from '../lib/prefs'
import { StreakCard } from '../components/StreakCard'
import { CoupCard } from '../components/CoupCard'
import { QUEST_IDEAS, type QuestIdea } from '../game/questIdeas'

type Tab = 'active' | 'daily' | 'sent' | 'log'
const OPEN = ['accepted', 'in_progress', 'paused', 'awaiting_confirmation', 'scheduled']

export function Quests() {
  const s = useSnap()
  const route = useRoute()
  const [tab, setTab] = useState<Tab>((route.query.get('tab') as Tab) || 'active')
  const me = s.me.id

  const invites = s.missions.filter((m) => m.creatorId !== me && myAssignment(m, me)?.status === 'available')
  const active = s.missions.filter((m) => OPEN.includes(myAssignment(m, me)?.status ?? ''))
  const confirmations = pendingConfirmations(s)
  const sent = s.missions.filter((m) => m.creatorId === me && m.assignments.some((a) => a.assigneeId !== me))
  const drafts = s.missions.filter((m) => m.creatorId === me && m.status === 'draft')
  const log = s.missions
    .filter((m) => ['completed', 'declined', 'expired', 'cancelled'].includes(myAssignment(m, me)?.status ?? ''))
    .sort((a, b) => (myAssignment(b, me)?.completedAt ?? b.createdAt).localeCompare(myAssignment(a, me)?.completedAt ?? a.createdAt))

  return (
    <div className="screen haze">
      <Header
        kicker="Missionen"
        title="Quests"
        right={
          <div className="flex gap-2">
            <button className="btn btn-ghost !px-3.5 !py-3" onClick={() => navigate('board')} aria-label="Auftragsbrett">
              <Icon name="dice" size={18} /> Ideen
            </button>
            <button className="btn btn-primary !px-4 !py-3" onClick={() => navigate('new')} aria-label="Neue Mission">
              <Icon name="plus" size={18} strokeWidth={2.6} /> Neu
            </button>
          </div>
        }
      />
      <div className="sticky top-0 z-10 px-4 pb-3">
        <Segmented
          ariaLabel="Quest-Bereiche"
          value={tab}
          onChange={(v) => {
            sfx.tap()
            setTab(v)
          }}
          options={[
            { value: 'active', label: `Aktiv${invites.length ? ` ·${invites.length}` : ''}` },
            { value: 'daily', label: 'Daily' },
            { value: 'sent', label: `Vergeben${confirmations.length ? ` ·${confirmations.length}` : ''}` },
            { value: 'log', label: 'Log' },
          ]}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="space-y-6 px-4">
          {tab === 'active' && (
            <>
              <StreakCard />
              <CoupCard compact />
              {invites.length > 0 && (
                <Section title="Neue Einladungen" accent>
                  {invites.map((m) => (
                    <MissionCard key={m.id} mission={m} />
                  ))}
                </Section>
              )}
              {active.length > 0 ? (
                <Section title="Laufende Missionen">
                  {active.map((m) => (
                    <MissionCard key={m.id} mission={m} />
                  ))}
                </Section>
              ) : (
                invites.length === 0 && (
                  <Empty
                    icon="quests"
                    title="Freeroam"
                    text="Keine aktiven Missionen. Hol dir einen Auftrag vom Brett – oder schick deiner Crew eine Herausforderung."
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        <button className="btn btn-primary" onClick={() => navigate('board')}>
                          <Icon name="dice" size={18} /> Auftragsbrett
                        </button>
                        <button className="btn btn-ghost" onClick={() => navigate('new')}>
                          Eigene Mission
                        </button>
                      </div>
                    }
                  />
                )
              )}
            </>
          )}
          {tab === 'daily' && <DailyTab />}
          {tab === 'sent' && (
            <>
              {confirmations.length > 0 && (
                <Section title="Bestätigung benötigt" accent>
                  {confirmations.map(({ mission }) => (
                    <MissionCard key={mission.id} mission={mission} />
                  ))}
                </Section>
              )}
              {drafts.length > 0 && (
                <Section title="Entwürfe">
                  {drafts.map((m) => (
                    <MissionCard key={m.id} mission={m} compact />
                  ))}
                </Section>
              )}
              {sent.filter((m) => m.status !== 'draft').length > 0 ? (
                <Section title="Von dir vergeben">
                  {sent
                    .filter((m) => m.status !== 'draft')
                    .map((m) => (
                      <MissionCard key={m.id} mission={m} compact />
                    ))}
                </Section>
              ) : (
                drafts.length === 0 && <Empty icon="send" title="Noch nichts vergeben" text="Schick einem Crew-Mitglied eine Mission – sie landet direkt in eurem Chat und auf der Karte." />
              )}
            </>
          )}
          {tab === 'log' &&
            (log.length ? (
              <Section title="Mission Log">
                {log.map((m) => (
                  <MissionCard key={m.id} mission={m} compact />
                ))}
              </Section>
            ) : (
              <Empty icon="trophy" title="Noch leer" text="Abgeschlossene Missionen landen hier in deinem Log." />
            ))}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Section({ title, children, accent }: { title: string; children: React.ReactNode; accent?: boolean }) {
  return (
    <section>
      <h2 className={`label mb-2.5 px-1 ${accent ? '!text-pink' : ''}`}>{title}</h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}

// ------------------------------------------------------------------ daily quests & goals
function DailyTab() {
  const s = useSnap()
  const { act, showReward, backend } = useGame()
  const [editor, setEditor] = useState(false)
  const [goalEditor, setGoalEditor] = useState(false)
  const [valueFor, setValueFor] = useState<RecurringQuest | null>(null)
  const [menuFor, setMenuFor] = useState<RecurringQuest | null>(null)
  const confirm = useConfirm()
  const today = localDate(new Date(), s.settings.timezone)
  const cap = backend?.config.caps.selfXpPerDay ?? 600
  const quests = s.quests.filter((q) => q.active)
  const paused = s.quests.filter((q) => !q.active)
  const doneToday = quests.filter((q) => questState(q, today).doneToday).length

  const complete = async (q: RecurringQuest, value?: number) => {
    if (q.valueTarget != null && value === undefined) return setValueFor(q)
    const r = await act((b) => b.completeQuest(q.id, value ?? null))
    if (r) {
      sfx.check()
      showReward(r)
    }
  }

  const goalStats = useMemo(() => {
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)
    return Object.fromEntries(
      s.goals.map((g) => {
        const linked = s.quests.filter((q) => q.goalId === g.id)
        const total = linked.reduce((n, q) => n + q.completions.length, 0)
        const week = linked.reduce((n, q) => n + q.completions.filter((c) => c.date >= weekAgo).length, 0)
        const missions = s.missions.filter((m) => g.skill && m.skills.includes(g.skill) && myAssignment(m, s.me.id)?.status === 'completed').length
        return [g.id, { linked, total, week, missions }]
      }),
    )
  }, [s])
  const showCaps = usePrefs().showCaps

  return (
    <div className="space-y-6">
      <div className="panel rounded-[22px] p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="label">Heute</div>
            {quests.length ? (
              <div className="display mt-1 text-4xl">
                {doneToday}
                <span className="text-mute">/{quests.length}</span>
              </div>
            ) : (
              <div className="display mt-1 text-2xl text-mute">Noch frei</div>
            )}
          </div>
          {showCaps && <div className="text-right">
            <div className="label">Eigene XP heute</div>
            <div className="font-cond text-lg font-bold text-gold">
              {s.selfXpToday} / {cap}
            </div>
          </div>}
        </div>
        {showCaps && (
          <>
            <Bar value={s.selfXpToday / cap} className="mt-3" />
            <p className="mt-2 text-xs text-mute">Tageslimit für selbst erstellte Aufgaben – damit XP etwas bedeuten. Ruhetage kosten nichts.</p>
          </>
        )}
      </div>

      <section>
        <div className="mb-2.5 flex items-center justify-between px-1">
          <h2 className="label">Daily Quests</h2>
          <button className="label flex items-center gap-1 !text-pink" onClick={() => setEditor(true)}>
            <Icon name="plus" size={14} /> Quest
          </button>
        </div>
        {quests.length === 0 ? (
          <Empty
            icon="sun"
            title="Deine Routinen"
            text="Lege wiederkehrende Aufgaben an – täglich, an bestimmten Tagen oder flexibel ×-mal pro Woche."
            action={
              <div className="space-y-4">
                <QuickStart />
                <button className="btn btn-ghost" onClick={() => setEditor(true)}>
                  Eigene Daily Quest
                </button>
              </div>
            }
          />
        ) : (
          <div className="space-y-2">
            {quests.map((q) => (
              <QuestRow key={q.id} q={q} today={today} onComplete={() => complete(q)} onMenu={() => setMenuFor(q)} />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-2.5 flex items-center justify-between px-1">
          <h2 className="label">Langfristige Ziele</h2>
          <button className="label flex items-center gap-1 !text-pink" onClick={() => setGoalEditor(true)}>
            <Icon name="plus" size={14} /> Ziel
          </button>
        </div>
        {s.goals.length === 0 ? (
          <p className="px-1 text-sm text-mute">Verbinde Daily Quests mit einem Ziel wie „Fitter werden“ und sieh, was du tatsächlich dafür tust.</p>
        ) : (
          <div className="space-y-2.5">
            {s.goals.map((g) => {
              const st = goalStats[g.id]
              return (
                <div key={g.id} className="panel rounded-[22px] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="display text-2xl">{g.title}</div>
                      {g.skill && <div className="label mt-1 !text-violet">{SKILL_LABEL[g.skill]}</div>}
                    </div>
                    <button
                      className="grid h-8 w-8 place-items-center rounded-full bg-white/5 text-mute"
                      aria-label="Ziel löschen"
                      onClick={async () => (await confirm.ask('Ziel löschen?', 'Verknüpfte Quests bleiben erhalten.', 'Löschen', true)) && act((b) => b.deleteGoal(g.id))}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <Stat n={st.week} label="Diese Woche" />
                    <Stat n={st.total} label="Insgesamt" />
                    <Stat n={st.missions} label="Missionen" />
                  </div>
                  {st.linked.length > 0 && <div className="mt-3 text-xs text-mute">{st.linked.map((q) => q.title).join(' · ')}</div>}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {paused.length > 0 && (
        <section>
          <h2 className="label mb-2.5 px-1">Pausiert</h2>
          <div className="space-y-2 opacity-70">
            {paused.map((q) => (
              <QuestRow key={q.id} q={q} today={today} onComplete={() => undefined} onMenu={() => setMenuFor(q)} />
            ))}
          </div>
        </section>
      )}

      <QuestEditor open={editor} onClose={() => setEditor(false)} />
      <GoalEditor open={goalEditor} onClose={() => setGoalEditor(false)} />
      <ValueSheet
        quest={valueFor}
        onClose={() => setValueFor(null)}
        onSubmit={(v) => {
          const q = valueFor!
          setValueFor(null)
          void complete(q, v)
        }}
      />
      <Sheet open={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.title}>
        {menuFor && (
          <div className="space-y-2">
            <button
              className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3.5 font-semibold"
              onClick={async () => {
                await act((b) => b.setQuestActive(menuFor.id, !menuFor.active))
                setMenuFor(null)
              }}
            >
              <Icon name={menuFor.active ? 'pause' : 'play'} /> {menuFor.active ? 'Pausieren (ohne Nachteile)' : 'Fortsetzen'}
            </button>
            <button
              className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3.5 font-semibold text-danger"
              onClick={async () => {
                const q = menuFor
                setMenuFor(null)
                if (await confirm.ask('Quest löschen?', 'Bereits verdiente XP bleiben dir erhalten.', 'Löschen', true)) await act((b) => b.deleteQuest(q.id))
              }}
            >
              <Icon name="trash" /> Löschen
            </button>
          </div>
        )}
      </Sheet>
      {confirm.node}
    </div>
  )
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl bg-black/25 py-2">
      <div className="display text-2xl">{n}</div>
      <div className="label !text-[0.6rem]">{label}</div>
    </div>
  )
}

function QuestRow({ q, today, onComplete, onMenu }: { q: RecurringQuest; today: string; onComplete(): void; onMenu(): void }) {
  const { backend } = useGame()
  const st = questState(q, today)
  const r = backend?.config.rewards[q.difficulty]
  const done = !st.canComplete
  return (
    <div className={`flex items-center gap-3 rounded-[20px] border border-white/[.07] p-3 transition ${done ? 'bg-success/[.07]' : 'bg-asphalt/80'}`}>
      <button
        onClick={onComplete}
        disabled={done || !q.active}
        aria-label={done ? `${q.title} erledigt` : `${q.title} abschließen`}
        className={`grid h-11 w-11 shrink-0 rotate-45 place-items-center rounded-xl border-2 transition ${done ? 'border-success bg-success' : 'border-white/25 hover:border-pink'}`}
      >
        {done && <Icon name="check" size={20} strokeWidth={3} className="-rotate-45 text-midnight" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className={`truncate font-semibold ${done ? 'text-mute line-through decoration-success/60' : ''}`}>{q.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-mute">
          <span className={st.plannedToday ? '' : 'opacity-60'}>{st.label}</span>
          {q.frequency !== 'daily' && (
            <span className="font-semibold text-violet">
              {st.periodCount}/{st.periodTarget} {q.frequency === 'monthly' ? 'Monat' : 'Woche'}
            </span>
          )}
          {q.valueTarget != null && (
            <span>
              Ziel {q.valueTarget} {q.valueUnit}
            </span>
          )}
          {r && (
            <span className="text-gold">
              +{r.xp} XP · +{r.credits} ¢
            </span>
          )}
        </div>
      </div>
      <button onClick={onMenu} className="grid h-9 w-9 place-items-center rounded-full text-mute" aria-label="Quest-Optionen">
        <Icon name="more" />
      </button>
    </div>
  )
}

/** one tap, one routine: a daily idea from a few groups, created as it is */
function QuickStart() {
  const { act, backend } = useGame()
  const [busy, setBusy] = useState<string | null>(null)
  const maxIdx = DIFFICULTIES.indexOf(backend?.config.caps.maxQuestDifficulty ?? 'normal')
  const picks = useMemo(
    () => ['Körper', 'Kopf', 'Alltag', 'Draußen'].map((g) => QUEST_IDEAS.find((x) => x.group === g)?.items.find((i) => i.frequency === 'daily')).filter((i): i is QuestIdea => !!i),
    [],
  )
  return (
    <div>
      <div className="label mb-2">Schnellstart · ein Tipp</div>
      <div className="flex flex-wrap justify-center gap-2">
        {picks.map((i) => (
          <button
            key={i.title}
            className="chip !py-2"
            disabled={!!busy}
            onClick={async () => {
              sfx.tap()
              setBusy(i.title)
              await act(
                (b) =>
                  b.createQuest({
                    title: i.title,
                    difficulty: DIFFICULTIES.indexOf(i.difficulty) > maxIdx ? DIFFICULTIES[maxIdx] : i.difficulty,
                    skills: i.skills,
                    frequency: i.frequency,
                    valueTarget: i.value?.target ?? null,
                    valueUnit: i.value?.unit ?? null,
                  }),
                { success: `„${i.title}“ angelegt` },
              )
              setBusy(null)
            }}
          >
            <Icon name="plus" size={14} strokeWidth={2.6} /> {i.title}
          </button>
        ))}
      </div>
    </div>
  )
}

const FREQS: { value: QuestFrequency; label: string }[] = [
  { value: 'daily', label: 'Täglich' },
  { value: 'weekdays', label: 'Bestimmte Tage' },
  { value: 'flex', label: '×-mal / Woche' },
  { value: 'weekly', label: 'Wöchentlich' },
  { value: 'monthly', label: 'Monatlich' },
]

function QuestEditor({ open, onClose }: { open: boolean; onClose(): void }) {
  const s = useSnap()
  const { act, backend } = useGame()
  const [title, setTitle] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [skills, setSkills] = useState<SkillKey[]>([])
  const [freq, setFreq] = useState<QuestFrequency>('daily')
  const [days, setDays] = useState<number[]>([1, 3, 5])
  const [times, setTimes] = useState(3)
  const [goalId, setGoalId] = useState('')
  const [useValue, setUseValue] = useState(false)
  const [target, setTarget] = useState('1000')
  const [unit, setUnit] = useState('Schritte')
  const maxIdx = DIFFICULTIES.indexOf(backend?.config.caps.maxQuestDifficulty ?? 'normal')
  const [group, setGroup] = useState(0)
  const apply = (i: QuestIdea) => {
    sfx.tap()
    setTitle(i.title)
    setDifficulty(DIFFICULTIES.indexOf(i.difficulty) > maxIdx ? DIFFICULTIES[maxIdx] : i.difficulty)
    setSkills(i.skills)
    setFreq(i.frequency)
    setUseValue(!!i.value)
    if (i.value) {
      setTarget(String(i.value.target))
      setUnit(i.value.unit)
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Daily Quest" tall>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault()
          const ok = await act(
            (b) =>
              b.createQuest({
                title,
                difficulty,
                skills,
                frequency: freq,
                weekdays: freq === 'weekdays' ? days : undefined,
                timesPerWeek: times,
                goalId: goalId || null,
                valueTarget: useValue ? Number(target) : null,
                valueUnit: useValue ? unit : null,
              }),
            { success: 'Daily Quest angelegt' },
          )
          if (ok !== undefined) {
            setTitle('')
            onClose()
          }
        }}
      >
        <div>
          <input className="field !text-lg" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. 20 Seiten lesen" maxLength={120} required aria-label="Titel" />
          <div className="mt-3 flex gap-3 text-xs font-semibold" role="tablist" aria-label="Vorschläge">
            {QUEST_IDEAS.map((g, i) => (
              <button type="button" role="tab" aria-selected={group === i} key={g.group} className={group === i ? 'text-pink' : 'text-mute'} onClick={() => setGroup(i)}>
                {g.group}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUEST_IDEAS[group].items.map((i) => (
              <button type="button" key={i.title} className="chip !text-[0.72rem]" aria-pressed={title === i.title} onClick={() => apply(i)}>
                {i.title}
                {i.value ? ` · ${i.value.target.toLocaleString('de-DE')} ${i.value.unit}` : ''}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="label mb-2">Rhythmus</div>
          <div className="flex flex-wrap gap-2">
            {FREQS.map((f) => (
              <button type="button" key={f.value} className="chip" aria-pressed={freq === f.value} onClick={() => setFreq(f.value)}>
                {f.label}
              </button>
            ))}
          </div>
          {freq === 'weekdays' && (
            <div className="mt-3 flex gap-1.5">
              {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d, i) => (
                <button
                  type="button"
                  key={d}
                  aria-pressed={days.includes(i + 1)}
                  className="chip flex-1 justify-center !px-0"
                  onClick={() => setDays(days.includes(i + 1) ? days.filter((x) => x !== i + 1) : [...days, i + 1])}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          {freq === 'flex' && (
            <div className="mt-3 flex items-center gap-3">
              <input type="range" min={1} max={7} value={times} onChange={(e) => setTimes(Number(e.target.value))} className="flex-1 accent-pink" aria-label="Mal pro Woche" />
              <span className="display w-20 text-right text-2xl">{times}× / Wo</span>
            </div>
          )}
        </div>
        <div>
          <div className="label mb-2">Schwierigkeit</div>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.slice(0, maxIdx + 1).map((d) => (
              <button type="button" key={d} className="chip" aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>
                {DIFFICULTY_LABEL[d]} · {backend?.config.rewards[d].xp} XP
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="label mb-2">Fähigkeiten</div>
          <div className="flex flex-wrap gap-2">
            {SKILLS.map((k) => (
              <button type="button" key={k} className="chip" aria-pressed={skills.includes(k)} onClick={() => setSkills(skills.includes(k) ? skills.filter((x) => x !== k) : [...skills, k])}>
                {SKILL_LABEL[k]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <button type="button" role="switch" aria-checked={useValue} className="chip" onClick={() => setUseValue(!useValue)}>
            <Icon name="ruler" size={14} /> Messwert erfassen
          </button>
          {useValue && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input className="field" type="number" inputMode="decimal" min={1} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Zielwert" />
              <input className="field" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={24} aria-label="Einheit" />
              <p className="col-span-2 text-xs text-mute">Werte (z. B. Schritte) trägst du selbst ein – es gibt keinen Zugriff auf Gesundheits-Apps.</p>
            </div>
          )}
        </div>
        {s.goals.length > 0 && (
          <label className="block">
            <span className="label">Ziel</span>
            <select className="field mt-1" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
              <option value="">Kein Ziel</option>
              {s.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-black/25 p-3">
          <span className="text-sm text-mute">Belohnung pro Abschluss</span>
          {backend && <Rewards xp={backend.config.rewards[difficulty].xp} credits={backend.config.rewards[difficulty].credits} compact />}
        </div>
        <button className="btn btn-primary w-full" disabled={!title.trim() || (freq === 'weekdays' && days.length === 0)}>
          Quest anlegen
        </button>
      </form>
    </Sheet>
  )
}

function GoalEditor({ open, onClose }: { open: boolean; onClose(): void }) {
  const { act } = useGame()
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [skill, setSkill] = useState<SkillKey | ''>('')
  return (
    <Sheet open={open} onClose={onClose} title="Neues Ziel">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          const ok = await act((b) => b.createGoal(title, desc, skill || null), { success: 'Ziel gesetzt' })
          if (ok) {
            setTitle('')
            setDesc('')
            onClose()
          }
        }}
      >
        <input className="field !text-lg" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Fitter werden" required maxLength={120} aria-label="Ziel" />
        <textarea className="field min-h-20" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Warum ist dir das wichtig? (optional)" maxLength={1000} />
        <div className="flex flex-wrap gap-2">
          {SKILLS.map((k) => (
            <button type="button" key={k} className="chip" aria-pressed={skill === k} onClick={() => setSkill(skill === k ? '' : k)}>
              {SKILL_LABEL[k]}
            </button>
          ))}
        </div>
        <button className="btn btn-primary w-full" disabled={!title.trim()}>
          Ziel speichern
        </button>
      </form>
    </Sheet>
  )
}

function ValueSheet({ quest, onClose, onSubmit }: { quest: RecurringQuest | null; onClose(): void; onSubmit(v: number): void }) {
  const [v, setV] = useState('')
  return (
    <Sheet open={!!quest} onClose={onClose} title={quest?.title}>
      {quest && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit(Number(v))
            setV('')
          }}
          className="space-y-4"
        >
          <p className="text-sm text-mute">
            Trag deinen Wert ein. Ziel: {quest.valueTarget} {quest.valueUnit}
          </p>
          <div className="flex items-center gap-3">
            <input className="field !text-2xl" type="number" inputMode="decimal" autoFocus value={v} onChange={(e) => setV(e.target.value)} aria-label="Wert" />
            <span className="font-cond text-lg">{quest.valueUnit}</span>
          </div>
          <DifficultyPips d={quest.difficulty} />
          <button className="btn btn-primary w-full" disabled={!v}>
            Eintragen
          </button>
        </form>
      )}
    </Sheet>
  )
}
