import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { myAssignment, OPEN_STATES, useGame, useSnap } from '../lib/store'
import { back, navigate } from '../lib/router'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/Avatar'
import { DifficultyPips, FilePreview, METHOD_LABEL, MISSION_TYPES, MissionGlyph, Rewards, Sheet, STATUS_LABEL, TypeBadge, useConfirm } from '../components/ui'
import { DIFFICULTY_LABEL, SKILL_LABEL } from '../game/config'
import { dateTime, distance, euro, fromLocalInput, until } from '../lib/format'
import { currentPosition, navLinks } from '../lib/geo'
import { distanceM } from '../game/rules'
import type { Assignment, Mission } from '../lib/types'
import { sfx } from '../lib/sfx'
import { prefs } from '../lib/prefs'

export function MissionDetail({ id }: { id: string }) {
  const s = useSnap()
  const { act } = useGame()
  const m = s.missions.find((x) => x.id === id)
  const [sheet, setSheet] = useState<null | 'complete' | 'postpone' | 'negotiate' | 'nav'>(null)
  const confirm = useConfirm()

  if (!m) {
    return (
      <Shell>
        <div className="grid h-full place-items-center p-8 text-center">
          <div>
            <p className="display text-3xl">Mission nicht gefunden</p>
            <p className="mt-2 text-mute">Sie wurde gelöscht oder du hast keinen Zugriff.</p>
            <button className="btn btn-ghost mt-6" onClick={() => back('quests')}>
              Zurück
            </button>
          </div>
        </div>
      </Shell>
    )
  }

  const me = s.me.id
  const a = myAssignment(m, me)
  const isCreator = m.creatorId === me
  const creator = s.profiles[m.creatorId]
  const t = MISSION_TYPES[m.type]
  const activeStates = ['accepted', 'in_progress', 'paused']
  const respond = (action: string, note?: string, untilIso?: string) =>
    act((b) => b.respondMission(a!.id, action as never, note, untilIso)).then((r) => {
      if (r !== undefined) sfx.check()
      return r
    })

  return (
    <Shell>
      {/* hero */}
      <div className="relative overflow-hidden px-5 pt-[calc(var(--safe-top)+64px)] pb-6">
        {m.imageUrl ? (
          <>
            <img src={m.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
            <div className="absolute inset-0 bg-gradient-to-b from-midnight/30 via-midnight/60 to-midnight" />
          </>
        ) : (
          <div className="absolute inset-0" style={{ background: `radial-gradient(120% 80% at 80% 0%, ${t.color}40, transparent 60%), radial-gradient(80% 60% at 0% 20%, #A18AFF22, transparent 60%)` }} />
        )}
        <div className="relative">
          <div className="flex items-center gap-3">
            <MissionGlyph type={m.type} size={46} />
            <div>
              <TypeBadge type={m.type} />
              <div className="mt-1 flex items-center gap-2">
                <DifficultyPips d={m.difficulty} />
                <span className="label !text-[0.65rem]">{DIFFICULTY_LABEL[m.difficulty]}</span>
              </div>
            </div>
          </div>
          <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="display mt-5 text-[2.7rem] leading-[0.95]">
            {m.title}
          </motion.h1>
          <div className="mt-4 flex items-center gap-3">
            {creator && <Avatar profile={creator} size={34} />}
            <div className="text-sm">
              <div className="text-mute">{isCreator ? 'Von dir erstellt' : 'Auftrag von'}</div>
              {!isCreator && <div className="font-semibold">{creator?.playerName ?? 'Unbekannt'}</div>}
            </div>
            {a && (
              <span
                className={`ml-auto rounded-full px-3 py-1 font-cond text-sm font-bold uppercase tracking-wider ${
                  a.status === 'completed' ? 'bg-success text-midnight' : a.status === 'available' ? 'bg-pink text-midnight' : 'bg-white/10'
                }`}
              >
                {STATUS_LABEL[a.status]}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-5 px-5 pb-40">
        {/* rewards */}
        <div className="panel flex items-center justify-between rounded-2xl px-4 py-3">
          <span className="label">{a?.granted ? 'Erhalten' : 'Belohnung'}</span>
          {a?.granted ? <Rewards {...a.granted} /> : <Rewards xp={m.rewardXp} credits={m.rewardCredits} bond={m.rewardBond} />}
        </div>
        {a?.granted && a.granted.xp === 0 && <p className="-mt-3 text-xs text-mute">Tageslimit erreicht – der Abschluss zählt trotzdem für deinen Log.</p>}

        {m.description ? (
          <p className="leading-relaxed whitespace-pre-line">{m.description}</p>
        ) : (
          <p className="leading-relaxed text-mute">{BRIEF[m.type]}</p>
        )}

        {a && <Track a={a} method={m.completionMethod} />}

        {/* meta */}
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Meta icon={METHOD_LABEL[m.completionMethod].icon} label="Abschluss" value={METHOD_LABEL[m.completionMethod].label} />
          {m.estMinutes && <Meta icon="clock" label="Dauer" value={m.estMinutes >= 60 ? `${(m.estMinutes / 60).toFixed(1).replace('.0', '')} Std.` : `${m.estMinutes} Min.`} />}
          {m.deadline && <Meta icon="flag" label="Deadline" value={`${dateTime(m.deadline)} · ${until(m.deadline)}`} warn />}
          {m.startsAt && <Meta icon="calendar" label="Start" value={dateTime(m.startsAt)} />}
          {m.costEstimate != null && <Meta icon="coin" label="Kosten (ca.)" value={euro(m.costEstimate)} />}
          {m.budgetLimit != null && <Meta icon="shield" label="Budget max." value={euro(m.budgetLimit)} />}
          {m.valueTarget != null && <Meta icon="ruler" label="Zielwert" value={`${m.valueTarget} ${m.valueUnit ?? ''}`} />}
          {m.skills.length > 0 && <Meta icon="bolt" label="Fähigkeiten" value={m.skills.map((k) => SKILL_LABEL[k]).join(', ')} />}
        </div>

        {m.lat != null && m.lng != null && (
          <div className="panel flex items-center gap-3 rounded-2xl p-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/5">
              <Icon name="pin" className="text-pink" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{m.placeName ?? 'Zielort'}</div>
              <div className="text-xs text-mute">{m.completionMethod === 'gps' ? `Check-in im Umkreis von ${m.radiusM} m` : 'Ort der Mission'}</div>
            </div>
            <button className="grid h-10 w-10 place-items-center rounded-xl bg-white/10" aria-label="Auf der Karte zeigen" onClick={() => navigate(`world?lat=${m.lat}&lng=${m.lng}&name=${encodeURIComponent(m.placeName ?? m.title)}`)}>
              <Icon name="world" size={19} />
            </button>
            <button className="grid h-10 w-10 place-items-center rounded-xl bg-white/10" aria-label="Navigation" onClick={() => setSheet('nav')}>
              <Icon name="route" size={19} />
            </button>
          </div>
        )}

        {/* objectives */}
        {m.objectives.length > 0 && (
          <div>
            <h2 className="label mb-2">Teilaufgaben</h2>
            <div className="space-y-1.5">
              {m.objectives.map((o) => {
                const done = a?.doneObjectives.includes(o.id)
                const can = a && activeStates.includes(a.status)
                return (
                  <button
                    key={o.id}
                    disabled={!can}
                    onClick={() => {
                      sfx.check()
                      void act((b) => b.toggleObjective(a!.id, o.id, !done))
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white/[.04] px-4 py-3 text-left disabled:cursor-default"
                  >
                    <span className={`grid h-6 w-6 shrink-0 rotate-45 place-items-center rounded-md border-2 ${done ? 'border-success bg-success' : 'border-white/25'}`}>
                      {done && <Icon name="check" size={13} strokeWidth={3.5} className="-rotate-45 text-midnight" />}
                    </span>
                    <span className={done ? 'text-mute line-through' : ''}>{o.title}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {m.altPaths.length > 0 && (
          <div>
            <h2 className="label mb-2">Alternative Lösungswege</h2>
            <ul className="space-y-1.5">
              {m.altPaths.map((p, i) => (
                <li key={i} className="flex gap-2 rounded-2xl bg-white/[.04] px-4 py-3 text-sm">
                  <Icon name="route" size={16} className="mt-0.5 shrink-0 text-violet" /> {p}
                </li>
              ))}
            </ul>
          </div>
        )}

        {a?.responseNote && a.status !== 'completed' && (
          <div className="rounded-2xl border border-gold/30 bg-gold/10 p-3 text-sm">
            <span className="label !text-gold">Notiz</span>
            <p className="mt-1">{a.responseNote}</p>
          </div>
        )}
        {a?.status === 'scheduled' && a.postponedUntil && <p className="text-sm text-mute">Verschoben bis {dateTime(a.postponedUntil)}.</p>}

        {/* participants (creator view & co-op) */}
        {(isCreator || m.assignments.length > 1) && (
          <div>
            <h2 className="label mb-2">Beteiligte</h2>
            <div className="space-y-2">
              {m.assignments.map((x) => (
                <Participant key={x.id} mission={m} a={x} />
              ))}
            </div>
          </div>
        )}

        {isCreator && m.status !== 'cancelled' && (m.status === 'draft' || m.assignments.some((x) => OPEN_STATES.has(x.status))) && (
          <button
            className="label flex items-center gap-2 !text-danger"
            onClick={async () => {
              const draft = m.status === 'draft'
              if (await confirm.ask(draft ? 'Entwurf löschen?' : 'Mission abbrechen?', draft ? 'Der Entwurf wird gelöscht.' : 'Offene Teilnahmen werden ohne Nachteile beendet.', draft ? 'Löschen' : 'Abbrechen', true)) {
                await act((b) => b.cancelMission(m.id), { success: draft ? 'Entwurf gelöscht' : 'Mission abgebrochen' })
                if (draft) back('quests')
              }
            }}
          >
            <Icon name="trash" size={15} /> {m.status === 'draft' ? 'Entwurf löschen' : 'Mission abbrechen'}
          </button>
        )}
      </div>

      {/* action bar */}
      <ActionBar>
        {isCreator && m.status === 'draft' ? (
          <button className="btn btn-primary w-full" onClick={() => act((b) => b.publishMission(m.id), { success: 'Mission gesendet' })}>
            <Icon name="send" size={18} /> Jetzt senden
          </button>
        ) : a?.status === 'available' ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <button className="btn btn-ghost !px-2 !text-xs" onClick={() => respond('decline')}>
                Ablehnen
              </button>
              <button className="btn btn-ghost !px-2 !text-xs" onClick={() => setSheet('postpone')}>
                Später
              </button>
              <button className="btn btn-ghost !px-2 !text-xs" onClick={() => setSheet('negotiate')}>
                Abstimmen
              </button>
            </div>
            <button className="btn btn-primary w-full !py-4 !text-lg" onClick={() => respond('accept').then((r) => r !== undefined && sfx.mission())}>
              Mission annehmen
            </button>
          </div>
        ) : a?.status === 'scheduled' ? (
          <button className="btn btn-primary w-full" onClick={() => respond('accept')}>
            Jetzt annehmen
          </button>
        ) : a && activeStates.includes(a.status) ? (
          <div className="flex gap-2">
            {a.status === 'paused' ? (
              <button className="btn btn-ghost" onClick={() => respond('resume')} aria-label="Fortsetzen">
                <Icon name="play" size={18} />
              </button>
            ) : a.status === 'in_progress' ? (
              <button className="btn btn-ghost" onClick={() => respond('pause')} aria-label="Pausieren">
                <Icon name="pause" size={18} />
              </button>
            ) : (
              <button className="btn btn-ghost" onClick={() => respond('start')}>
                Start
              </button>
            )}
            <button className="btn btn-primary flex-1 !py-4" onClick={async () => (!prefs().confirmComplete || (await confirm.ask('Mission abschließen?', 'Hast du wirklich alles erledigt?', 'Ja, abschließen'))) && setSheet('complete')}>
              {m.completionMethod === 'gps' ? (
                <>
                  <Icon name="gps" size={18} /> Check-in
                </>
              ) : (
                'Mission abschließen'
              )}
            </button>
          </div>
        ) : a?.status === 'awaiting_confirmation' ? (
          <div className="flex items-center gap-3 rounded-2xl bg-gold/10 px-4 py-3 text-sm text-gold">
            <Icon name="clock" /> {m.completionMethod === 'joint' ? 'Wartet auf die anderen Spieler' : `Wartet auf Bestätigung von ${creator?.playerName ?? 'Auftraggeber'}`}
          </div>
        ) : null}
      </ActionBar>

      <CompleteSheet open={sheet === 'complete'} onClose={() => setSheet(null)} mission={m} assignment={a} />
      <PostponeSheet open={sheet === 'postpone'} onClose={() => setSheet(null)} onPick={(iso) => respond('postpone', undefined, iso).then(() => setSheet(null))} />
      <NegotiateSheet open={sheet === 'negotiate'} onClose={() => setSheet(null)} onSend={(note) => respond('negotiate', note).then(() => setSheet(null))} />
      <Sheet open={sheet === 'nav'} onClose={() => setSheet(null)} title="Navigation">
        {m.lat != null &&
          navLinks(m.lat, m.lng!).map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noopener" className="mb-2 flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3.5 font-semibold">
              {l.label} <Icon name="chevron" size={18} className="text-mute" />
            </a>
          ))}
      </Sheet>
      {confirm.node}
    </Shell>
  )
}

/** a line of flavour when the mission came without a description */
const BRIEF: Record<Mission['type'], string> = {
  story: 'Ein Kapitel deiner Geschichte. Zieh es durch – der Rest der Stadt schaut zu.',
  relationship: 'Zeit zu zweit, ganz analog. Kein Handy-Marathon: einfach machen und es zählt.',
  daily: 'Kleiner Job für heute. Schnell erledigt, sauber abgehakt.',
  weekly: 'Eine Woche, ein Ziel. Teil es dir ein – Hauptsache, am Ende steht es.',
  exploration: 'Raus aus dem Viertel. Neue Straße, neuer Blick, neue Story.',
  coop: 'Allein geht das nicht. Hol deine Leute und erledigt es zusammen.',
  secret: 'Kein Wort zu niemandem. Was hier passiert, bleibt unter euch.',
  random: 'Zufall hat entschieden. Nimm es an – genau dafür ist die Stadt da.',
  personal: 'Dein Ziel, dein Tempo. Niemand sonst muss es verstehen.',
}

/** where this mission stands: received → accepted → on it → (confirmation) → paid */
function Track({ a, method }: { a: Assignment; method: Mission['completionMethod'] }) {
  const confirm = method === 'creator' || method === 'joint'
  const steps = ['Erhalten', 'Angenommen', 'Unterwegs', ...(confirm ? ['Bestätigung'] : []), 'Belohnt']
  const at: Record<string, number> = {
    available: 0,
    scheduled: 0,
    accepted: 1,
    in_progress: 2,
    paused: 2,
    awaiting_confirmation: confirm ? 3 : 2,
    completed: steps.length - 1,
  }
  const cur = at[a.status]
  if (cur === undefined) return null
  return (
    <div className="panel rounded-2xl px-4 py-3">
      <div className="flex items-center">
        {steps.map((label, i) => {
          const done = i < cur || a.status === 'completed'
          const now = i === cur && a.status !== 'completed'
          return (
            <div key={label} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <span
                  className={`grid h-5 w-5 rotate-45 place-items-center rounded-[5px] border-2 transition-colors ${
                    done ? 'border-success bg-success' : now ? 'border-pink bg-pink/20 shadow-[0_0_12px_#F498C3aa]' : 'border-white/15'
                  }`}
                >
                  {done && <Icon name="check" size={11} strokeWidth={3.5} className="-rotate-45 text-midnight" />}
                </span>
                <span className={`font-cond text-[0.62rem] font-bold tracking-wider uppercase ${now ? 'text-pink' : done ? 'text-ink' : 'text-mute'}`}>{label}</span>
              </div>
              {i < steps.length - 1 && <span className={`mx-1 mb-5 h-0.5 flex-1 rounded ${i < cur || a.status === 'completed' ? 'bg-success/70' : 'bg-white/10'}`} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      className="fixed inset-0 z-30 overflow-y-auto bg-midnight"
      initial={{ opacity: 0, scale: 1.02 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
    >
      <button
        onClick={() => back('quests')}
        className="glass fixed top-[calc(var(--safe-top)+12px)] left-4 z-40 grid h-11 w-11 place-items-center rounded-full"
        aria-label="Zurück"
      >
        <Icon name="back" />
      </button>
      <div className="mx-auto max-w-xl">{children}</div>
    </motion.div>
  )
}

function ActionBar({ children }: { children: React.ReactNode }) {
  if (!children) return null
  return (
    <div className="dock fixed inset-x-0 bottom-0 z-40 px-5 pt-3 pb-[calc(var(--safe-bottom)+16px)]">
      <div className="mx-auto max-w-xl">{children}</div>
    </div>
  )
}

function Meta({ icon, label, value, warn }: { icon: string; label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/[.04] px-3 py-2.5">
      <div className="label flex items-center gap-1.5 !text-[0.62rem]">
        <Icon name={icon} size={12} /> {label}
      </div>
      <div className={`mt-0.5 font-medium ${warn ? 'text-sunset' : ''}`}>{value}</div>
    </div>
  )
}

function Participant({ mission, a }: { mission: Mission; a: Assignment }) {
  const s = useSnap()
  const { act, toast } = useGame()
  const p = s.profiles[a.assigneeId]
  const [note, setNote] = useState('')
  const canConfirm = mission.creatorId === s.me.id && a.status === 'awaiting_confirmation' && mission.completionMethod !== 'joint' && a.assigneeId !== s.me.id
  return (
    <div className="rounded-2xl bg-white/[.04] p-3">
      <div className="flex items-center gap-3">
        {p && <Avatar profile={p} size={36} />}
        <div className="flex-1">
          <div className="font-semibold">{a.assigneeId === s.me.id ? 'Du' : p?.playerName ?? 'Spieler'}</div>
          <div className="text-xs text-mute">
            {STATUS_LABEL[a.status]}
            {mission.objectives.length > 0 && ` · ${a.doneObjectives.length}/${mission.objectives.length}`}
          </div>
        </div>
        {a.granted && <Rewards {...a.granted} compact />}
      </div>
      {a.proof && (a.proof.photoUrl || a.proof.note || a.proof.value != null || a.proof.distance != null) && (
        <div className="mt-3 space-y-2 rounded-xl bg-black/25 p-3 text-sm">
          {a.proof.photoUrl && <img src={a.proof.photoUrl} alt="Nachweis" className="max-h-72 w-full rounded-lg object-cover" />}
          {a.proof.note && <p>„{a.proof.note}“</p>}
          {a.proof.value != null && (
            <p className="text-mute">
              Wert: <b className="text-ink">{a.proof.value}</b> {mission.valueUnit}
            </p>
          )}
          {a.proof.distance != null && <p className="text-mute">GPS: {distance(a.proof.distance)} vom Ziel (±{Math.round(a.proof.accuracy ?? 0)} m)</p>}
        </div>
      )}
      {canConfirm && (
        <div className="mt-3 space-y-2">
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nachricht zum Abschluss (optional)" maxLength={500} />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-ghost" onClick={() => act((b) => b.confirmCompletion(a.id, false, note || 'Noch nicht ganz'), { success: 'Zurückgegeben' })}>
              Zurückgeben
            </button>
            <button
              className="btn btn-success"
              onClick={() =>
                act((b) => b.confirmCompletion(a.id, true, note || undefined)).then((r) => {
                  if (!r) return
                  sfx.complete()
                  const bond = 'bond' in r ? r.bond : 0
                  toast({ title: 'Bestätigt', body: bond ? `+${bond} Respekt für euer Duo` : 'Belohnung ausgezahlt', tone: 'success' })
                })
              }
            >
              Bestätigen
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function CompleteSheet({ open, onClose, mission: m, assignment: a }: { open: boolean; onClose(): void; mission: Mission; assignment?: Assignment }) {
  const s = useSnap()
  const { act, toast } = useGame()
  const [note, setNote] = useState('')
  const [value, setValue] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [gpsInfo, setGpsInfo] = useState<string | null>(null)
  const [gpsFailed, setGpsFailed] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  if (!a) return null
  const isSelf = m.creatorId === s.me.id
  const needsPhoto = m.completionMethod === 'photo' || (gpsFailed && isSelf)

  const submit = async (extra: Record<string, unknown> = {}) => {
    setBusy(true)
    const r = await act((b) =>
      b.submitCompletion(a.id, {
        note: note || undefined,
        photo,
        value: m.completionMethod === 'value' ? Number(value) : undefined,
        ...extra,
      }),
    )
    setBusy(false)
    if (!r) return
    onClose()
    if ('status' in r) {
      sfx.check()
      toast({ title: 'Wartet auf Bestätigung', body: m.completionMethod === 'joint' ? 'Sobald alle bestätigt haben, gibt es die Belohnung.' : 'Dein Auftraggeber wurde benachrichtigt.', tone: 'info' })
    } else sfx.complete()
  }

  const checkIn = async () => {
    setBusy(true)
    setGpsInfo('Suche GPS-Signal …')
    try {
      const p = await currentPosition()
      const d = distanceM(p.lat, p.lng, m.lat!, m.lng!)
      setGpsInfo(`Du bist ${distance(d)} entfernt (Genauigkeit ±${Math.round(p.accuracy)} m)`)
      setBusy(false)
      const r = await act((b) => b.submitCompletion(a.id, { lat: p.lat, lng: p.lng, accuracy: p.accuracy, note: note || undefined }), { silent: true })
      if (r) {
        onClose()
        sfx.complete()
        if ('status' in r) toast({ title: 'Wartet auf Bestätigung', tone: 'info' })
      } else {
        sfx.error()
        setGpsFailed(true)
      }
    } catch (e) {
      setBusy(false)
      sfx.error()
      setGpsInfo(e instanceof Error ? e.message : 'Standort nicht verfügbar')
      setGpsFailed(true)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={m.completionMethod === 'gps' ? 'GPS Check-in' : 'Mission abschließen'}>
      <div className="space-y-4">
        <p className="text-sm text-mute">{METHOD_LABEL[m.completionMethod].hint}</p>
        {m.completionMethod === 'value' && (
          <div className="flex items-center gap-3">
            <input className="field !text-2xl" type="number" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={String(m.valueTarget)} aria-label="Messwert" />
            <span className="font-cond text-lg whitespace-nowrap">/ {m.valueTarget} {m.valueUnit}</span>
          </div>
        )}
        {(needsPhoto || m.completionMethod !== 'gps') && (
          <div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            <button type="button" className={`flex w-full items-center gap-3 rounded-2xl border border-dashed px-4 py-3 text-left ${needsPhoto ? 'border-pink/60' : 'border-white/15'}`} onClick={() => fileRef.current?.click()}>
              {photo ? <FilePreview file={photo} className="h-14 w-14 rounded-lg object-cover" /> : <Icon name="camera" className="text-pink" />}
              <span className="text-sm">{photo ? 'Foto ändern' : needsPhoto ? 'Foto als Nachweis aufnehmen' : 'Foto hinzufügen (optional)'}</span>
            </button>
          </div>
        )}
        <textarea className="field min-h-16" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notiz für den Log (optional)" maxLength={500} />

        {m.completionMethod === 'gps' ? (
          <div className="space-y-2">
            {gpsInfo && <p className="rounded-xl bg-white/5 px-3 py-2 text-sm">{gpsInfo}</p>}
            <button className="btn btn-primary w-full !py-4" disabled={busy} onClick={checkIn}>
              <Icon name="gps" size={18} /> {gpsFailed ? 'Erneut versuchen' : 'Jetzt einchecken'}
            </button>
            {gpsFailed && (
              <button className="btn btn-ghost w-full" disabled={busy || (isSelf && !photo)} onClick={() => submit({ requestManual: true })}>
                {isSelf ? 'Mit Foto bestätigen' : 'Bestätigung durch Auftraggeber anfordern'}
              </button>
            )}
            <p className="text-xs text-mute">Dein Standort wird nur für diesen Check-in einmalig abgefragt.</p>
          </div>
        ) : (
          <button className="btn btn-primary w-full !py-4" disabled={busy || (needsPhoto && !photo) || (m.completionMethod === 'value' && !value)} onClick={() => submit()}>
            {busy ? 'Wird übertragen …' : m.completionMethod === 'creator' && !isSelf ? 'Zur Bestätigung senden' : 'Jetzt abschließen'}
          </button>
        )}
      </div>
    </Sheet>
  )
}

function PostponeSheet({ open, onClose, onPick }: { open: boolean; onClose(): void; onPick(iso: string): void }) {
  const [custom, setCustom] = useState('')
  const at = (h: number, dayOffset = 0) => {
    const d = new Date()
    d.setDate(d.getDate() + dayOffset)
    d.setHours(h, 0, 0, 0)
    return d
  }
  const weekend = () => {
    const d = new Date()
    d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7))
    d.setHours(10, 0, 0, 0)
    return d
  }
  const options = [
    { label: 'In 1 Stunde', d: new Date(Date.now() + 3600e3) },
    { label: 'Heute Abend', d: at(19) },
    { label: 'Morgen früh', d: at(9, 1) },
    { label: 'Am Wochenende', d: weekend() },
  ].filter((o) => o.d.getTime() > Date.now() + 60e3)
  return (
    <Sheet open={open} onClose={onClose} title="Später erledigen">
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button key={o.label} className="rounded-2xl bg-white/5 px-4 py-3 text-left" onClick={() => onPick(o.d.toISOString())}>
            <span className="block font-semibold">{o.label}</span>
            <span className="block text-xs text-mute">{dateTime(o.d.toISOString())}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <input type="datetime-local" className="field" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Eigener Zeitpunkt" />
        <button className="btn btn-primary !px-4" disabled={!custom} onClick={() => onPick(fromLocalInput(custom)!)}>
          OK
        </button>
      </div>
    </Sheet>
  )
}

function NegotiateSheet({ open, onClose, onSend }: { open: boolean; onClose(): void; onSend(note: string): void }) {
  const [note, setNote] = useState('')
  const quick = ['Lieber am Wochenende?', 'Können wir das gemeinsam machen?', 'Etwas kleiner vielleicht?', 'Andere Belohnung?']
  return (
    <Sheet open={open} onClose={onClose} title="Neu abstimmen">
      <p className="text-sm text-mute">Dein Vorschlag landet im Chat beim Auftraggeber. Die Mission bleibt offen.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {quick.map((q) => (
          <button key={q} className="chip !text-[0.72rem]" onClick={() => setNote(q)}>
            {q}
          </button>
        ))}
      </div>
      <textarea className="field mt-3 min-h-24" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Dein Vorschlag …" maxLength={500} />
      <button className="btn btn-primary mt-4 w-full" disabled={!note.trim()} onClick={() => onSend(note.trim())}>
        Vorschlag senden
      </button>
    </Sheet>
  )
}
