import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { friendsOf, useGame, useSnap } from '../lib/store'
import { back, navigate, useRoute } from '../lib/router'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/Avatar'
import { FilePreview, METHOD_LABEL, MISSION_TYPES, Rewards, Sheet } from '../components/ui'
import { DIFFICULTIES, DIFFICULTY_LABEL, SKILLS, SKILL_LABEL, type Difficulty, type SkillKey } from '../game/config'
import { baseRewards, difficultyIndex } from '../game/rules'
import type { CompletionMethod, MissionType } from '../lib/types'
import { fromLocalInput } from '../lib/format'
import { geocode, currentPosition, type GeoResult } from '../lib/geo'
import { WorldMap } from '../map/LazyWorldMap'
import { sfx } from '../lib/sfx'
import { ACTIVITY } from '../game/activities'

const TYPE_ORDER: MissionType[] = ['relationship', 'personal', 'exploration', 'coop', 'story', 'weekly', 'daily', 'secret', 'random']

export function MissionEditor() {
  const s = useSnap()
  const { act, backend } = useGame()
  const { query } = useRoute()
  const friends = friendsOf(s)
  const me = s.me.id
  const presetTo = query.get('to')

  // pre-filled from the mission board (#/new?tpl=…)
  const tpl = ACTIVITY[query.get('tpl') ?? '']
  const hasPlace = !!query.get('lat')
  const forSelf = query.get('self') === '1'

  const [title, setTitle] = useState(tpl?.title ?? query.get('text') ?? '')
  const [recipients, setRecipients] = useState<string[]>(
    forSelf ? [me] : presetTo ? [presetTo] : friends.length === 1 ? [friends[0].profile.id] : tpl && friends.length ? [] : [me],
  )
  const [difficulty, setDifficulty] = useState<Difficulty>(tpl?.difficulty ?? 'normal')
  const [type, setType] = useState<MissionType>(
    tpl
      ? forSelf && (tpl.type === 'relationship' || tpl.type === 'coop')
        ? 'personal'
        : tpl.type
      : presetTo
        ? friends.find((f) => f.profile.id === presetTo)?.connection.type === 'partner'
          ? 'relationship'
          : 'coop'
        : friends.length
          ? 'relationship'
          : 'personal',
  )
  const [advanced, setAdvanced] = useState<boolean>(hasPlace || !!tpl)
  const [description, setDescription] = useState(tpl?.desc ?? '')
  const [skills, setSkills] = useState<SkillKey[]>(tpl?.skills ?? [])
  const [objectives, setObjectives] = useState<string[]>(tpl?.objectives ?? [])
  const [methodChoice, setMethod] = useState<CompletionMethod | null>(tpl && !(tpl.method === 'gps' && !hasPlace) ? tpl.method : hasPlace && tpl ? 'gps' : null)
  const [place, setPlace] = useState<{ lat: number; lng: number; name: string | null } | null>(
    hasPlace ? { lat: Number(query.get('lat')), lng: Number(query.get('lng')), name: query.get('place') } : null,
  )
  const [radius, setRadius] = useState(100)
  const [valueTarget, setValueTarget] = useState(tpl?.value ? String(tpl.value.target) : '')
  const [valueUnit, setValueUnit] = useState(tpl?.value?.unit ?? '')
  const [startsAt, setStartsAt] = useState('')
  const [deadline, setDeadline] = useState('')
  const [estMinutes, setEstMinutes] = useState(tpl?.minutes ? String(tpl.minutes) : '')
  const [cost, setCost] = useState('')
  const [budget, setBudget] = useState('')
  const [altPaths, setAltPaths] = useState<string[]>([])
  const [image, setImage] = useState<File | null>(null)
  const [picker, setPicker] = useState(false)
  const [busy, setBusy] = useState(false)
  const imgRef = useRef<HTMLInputElement>(null)

  const selfOnly = recipients.length === 1 && recipients[0] === me
  const maxSelf = backend?.config.caps.maxSelfDifficulty ?? 'hard'
  // peer missions default to “Auftraggeber bestätigt”, own missions to self-confirmation
  const method: CompletionMethod = methodChoice ?? (selfOnly ? 'self' : 'creator')
  const effMethod: CompletionMethod = selfOnly && (method === 'creator' || method === 'joint') ? 'self' : method
  const rewards = useMemo(() => baseRewards(difficulty, { withBond: !selfOnly, coop: effMethod === 'joint' || type === 'coop' }, backend?.config), [difficulty, selfOnly, effMethod, type, backend])
  const cleanObjectives = objectives.map((o) => o.trim()).filter(Boolean)

  const problems: string[] = []
  if (!title.trim()) problems.push('Titel')
  if (recipients.length === 0) problems.push('Empfänger')
  if (effMethod === 'gps' && !place) problems.push('Ort für GPS-Check-in')
  if (effMethod === 'value' && !(Number(valueTarget) > 0)) problems.push('Zielwert')
  if (effMethod === 'checklist' && cleanObjectives.length === 0) problems.push('Teilaufgaben')
  if (effMethod === 'joint' && recipients.length < 2) problems.push('mind. 2 Spieler')

  const toggleRecipient = (id: string) => {
    sfx.tap()
    setRecipients((r) => {
      const next = r.includes(id) ? r.filter((x) => x !== id) : [...r, id]
      if (next.length === 1 && next[0] === me && difficultyIndex(difficulty) > difficultyIndex(maxSelf)) setDifficulty(maxSelf)
      return next
    })
  }

  const submit = async (asDraft = false) => {
    setBusy(true)
    const id = await act((b) =>
      b.createMission({
        title,
        description,
        type,
        difficulty,
        skills,
        recipientIds: recipients,
        completionMethod: effMethod,
        objectives: cleanObjectives,
        altPaths: altPaths.map((x) => x.trim()).filter(Boolean),
        lat: place?.lat ?? null,
        lng: place?.lng ?? null,
        placeName: place?.name ?? null,
        radiusM: radius,
        valueTarget: effMethod === 'value' ? Number(valueTarget) : null,
        valueUnit: effMethod === 'value' ? valueUnit || null : null,
        startsAt: fromLocalInput(startsAt),
        deadline: fromLocalInput(deadline),
        estMinutes: estMinutes ? Number(estMinutes) : null,
        costEstimate: cost ? Number(cost) : null,
        budgetLimit: budget ? Number(budget) : null,
        image,
        asDraft,
        sourceConversationId: query.get('from'),
      }),
    )
    setBusy(false)
    if (!id) return
    sfx.mission()
    const from = query.get('from')
    if (from) navigate(`chat/${from}`, { replace: true })
    else navigate(`mission/${id}`, { replace: true })
  }

  return (
    <motion.div className="fixed inset-0 z-30 overflow-y-auto bg-midnight" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 28, stiffness: 260 }}>
      <div className="haze min-h-full">
        <div className="mx-auto max-w-xl px-5 pt-[calc(var(--safe-top)+14px)] pb-44">
          <div className="flex items-center justify-between">
            <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('quests')} aria-label="Abbrechen">
              <Icon name="close" />
            </button>
            <span className="label !text-pink">Mission Editor</span>
            <span className="w-11" />
          </div>

          <textarea
            className="display mt-6 w-full resize-none bg-transparent text-[2.3rem] leading-[1] placeholder:text-white/20 focus:outline-none"
            rows={2}
            autoFocus={!title}
            value={title}
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))}
            placeholder="Was ist die Mission?"
            maxLength={120}
            aria-label="Missionstitel"
          />
          {!tpl && !title && (
            <button className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-gold" onClick={() => navigate('board', { replace: true })}>
              <Icon name="dice" size={15} /> Keine Idee? {'\u2192'} Auftragsbrett
            </button>
          )}

          {/* recipients */}
          <div className="mt-4">
            <div className="label mb-2">Für wen?</div>
            <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
              <RecipientChip label="Ich" active={recipients.includes(me)} onClick={() => toggleRecipient(me)} profile={s.me} />
              {friends.map((f) => (
                <RecipientChip key={f.profile.id} label={f.profile.playerName} active={recipients.includes(f.profile.id)} onClick={() => toggleRecipient(f.profile.id)} profile={f.profile} />
              ))}
              {friends.length === 0 && (
                <button className="flex shrink-0 flex-col items-center gap-1.5" onClick={() => navigate('crew')}>
                  <span className="grid h-14 w-14 place-items-center rounded-full border border-dashed border-white/25 text-mute">
                    <Icon name="plus" />
                  </span>
                  <span className="text-xs text-mute">Einladen</span>
                </button>
              )}
            </div>
          </div>

          {/* difficulty */}
          <div className="mt-6">
            <div className="label mb-2">Schwierigkeit</div>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((d) => {
                const locked = selfOnly && difficultyIndex(d) > difficultyIndex(maxSelf)
                return (
                  <button
                    key={d}
                    disabled={locked}
                    onClick={() => {
                      sfx.tap()
                      setDifficulty(d)
                    }}
                    aria-pressed={difficulty === d}
                    className={`relative rounded-2xl border px-2 py-2.5 text-center transition ${difficulty === d ? 'border-pink bg-pink/15' : 'border-white/10 bg-white/[.03]'} disabled:opacity-30`}
                  >
                    <div className="font-cond font-bold tracking-wider uppercase">{DIFFICULTY_LABEL[d]}</div>
                    <div className="text-xs text-gold">{backend?.config.rewards[d].xp} XP</div>
                    {locked && <Icon name="lock" size={12} className="absolute top-1.5 right-1.5" />}
                  </button>
                )
              })}
            </div>
            {selfOnly && <p className="mt-2 text-xs text-mute">Epic & Legendary gibt es nur von anderen Spielern.</p>}
          </div>

          {/* type */}
          <div className="mt-6">
            <div className="label mb-2">Missionstyp</div>
            <div className="flex flex-wrap gap-2">
              {TYPE_ORDER.map((k) => (
                <button key={k} className="chip" aria-pressed={type === k} onClick={() => setType(k)}>
                  <Icon name={MISSION_TYPES[k].icon} size={13} style={{ color: type === k ? undefined : MISSION_TYPES[k].color }} />
                  {MISSION_TYPES[k].label}
                </button>
              ))}
            </div>
          </div>

          <button className="mt-7 flex w-full items-center justify-between rounded-2xl bg-white/[.04] px-4 py-3.5" onClick={() => setAdvanced(!advanced)} aria-expanded={advanced}>
            <span className="font-cond font-bold tracking-wider uppercase">Erweiterte Einstellungen</span>
            <Icon name="chevron" className={`transition ${advanced ? 'rotate-90' : ''}`} />
          </button>

          <AnimatePresence initial={false}>
            {advanced && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="space-y-6 pt-5">
                  <textarea className="field min-h-24" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Briefing / Beschreibung" maxLength={2000} aria-label="Beschreibung" />

                  <div>
                    <div className="label mb-2">Abschluss</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(METHOD_LABEL) as CompletionMethod[]).map((k) => {
                        const disabled = selfOnly && (k === 'creator' || k === 'joint')
                        return (
                          <button
                            key={k}
                            disabled={disabled}
                            onClick={() => setMethod(k)}
                            aria-pressed={effMethod === k}
                            className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm transition disabled:opacity-30 ${effMethod === k ? 'border-violet bg-violet/15' : 'border-white/10 bg-white/[.03]'}`}
                          >
                            <Icon name={METHOD_LABEL[k].icon} size={17} className="shrink-0 text-violet" />
                            {METHOD_LABEL[k].label}
                          </button>
                        )
                      })}
                    </div>
                    {effMethod === 'value' && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <input className="field" type="number" inputMode="decimal" min={0} value={valueTarget} onChange={(e) => setValueTarget(e.target.value)} placeholder="Zielwert" aria-label="Zielwert" />
                        <input className="field" value={valueUnit} onChange={(e) => setValueUnit(e.target.value)} placeholder="Einheit (z. B. km)" maxLength={24} aria-label="Einheit" />
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="label">Teilaufgaben</span>
                      <button className="label flex items-center gap-1 !text-pink" onClick={() => setObjectives([...objectives, ''])}>
                        <Icon name="plus" size={13} /> Hinzufügen
                      </button>
                    </div>
                    <div className="space-y-2">
                      {objectives.map((o, i) => (
                        <div key={i} className="flex gap-2">
                          <input
                            className="field"
                            value={o}
                            autoFocus={!o}
                            onChange={(e) => setObjectives(objectives.map((x, j) => (j === i ? e.target.value : x)))}
                            placeholder={`Schritt ${i + 1}`}
                            maxLength={160}
                            aria-label={`Teilaufgabe ${i + 1}`}
                          />
                          <button className="grid w-12 shrink-0 place-items-center rounded-xl bg-white/5" onClick={() => setObjectives(objectives.filter((_, j) => j !== i))} aria-label="Entfernen">
                            <Icon name="close" size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="label mb-2">Ort</div>
                    {place ? (
                      <div className="flex items-center gap-3 rounded-2xl bg-white/[.04] p-3">
                        <Icon name="pin" className="text-pink" />
                        <span className="flex-1 truncate">{place.name ?? `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`}</span>
                        <button className="text-sm text-mute" onClick={() => setPicker(true)}>
                          Ändern
                        </button>
                        <button onClick={() => setPlace(null)} aria-label="Ort entfernen">
                          <Icon name="close" size={16} />
                        </button>
                      </div>
                    ) : (
                      <button className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/15 px-4 py-3 text-mute" onClick={() => setPicker(true)}>
                        <Icon name="pin" /> Ort auf der Karte wählen
                      </button>
                    )}
                    {place && effMethod === 'gps' && (
                      <div className="mt-3 flex items-center gap-3">
                        <span className="label">Radius</span>
                        <input type="range" min={25} max={1000} step={25} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="flex-1 accent-pink" aria-label="Check-in-Radius" />
                        <span className="w-16 text-right font-cond font-bold">{radius} m</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="label mb-2">Fähigkeiten</div>
                    <div className="flex flex-wrap gap-2">
                      {SKILLS.map((k) => (
                        <button key={k} className="chip" aria-pressed={skills.includes(k)} onClick={() => setSkills(skills.includes(k) ? skills.filter((x) => x !== k) : [...skills, k])}>
                          {SKILL_LABEL[k]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="label">Start</span>
                      <input type="datetime-local" className="field mt-1" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="label">Deadline</span>
                      <input type="datetime-local" className="field mt-1" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="label">Dauer (Min.)</span>
                      <input type="number" inputMode="numeric" min={1} className="field mt-1" value={estMinutes} onChange={(e) => setEstMinutes(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="label">Kosten (€)</span>
                      <input type="number" inputMode="decimal" min={0} step="0.01" className="field mt-1" value={cost} onChange={(e) => setCost(e.target.value)} />
                    </label>
                    <label className="col-span-2 block">
                      <span className="label">Budgetgrenze (€)</span>
                      <input type="number" inputMode="decimal" min={0} step="0.01" className="field mt-1" value={budget} onChange={(e) => setBudget(e.target.value)} />
                    </label>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="label">Alternative Lösungswege</span>
                      {altPaths.length < 5 && (
                        <button className="label flex items-center gap-1 !text-pink" onClick={() => setAltPaths([...altPaths, ''])}>
                          <Icon name="plus" size={13} /> Weg
                        </button>
                      )}
                    </div>
                    {altPaths.map((p, i) => (
                      <input
                        key={i}
                        className="field mb-2"
                        value={p}
                        onChange={(e) => setAltPaths(altPaths.map((x, j) => (j === i ? e.target.value : x)))}
                        placeholder="Plan B …"
                        maxLength={200}
                        aria-label={`Alternative ${i + 1}`}
                      />
                    ))}
                  </div>

                  <div>
                    <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
                    <button className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/15 px-4 py-3 text-mute" onClick={() => imgRef.current?.click()}>
                      {image ? <FilePreview file={image} className="h-12 w-12 rounded-lg object-cover" /> : <Icon name="image" />}
                      {image ? 'Coverbild ändern' : 'Coverbild hinzufügen'}
                    </button>
                  </div>

                  <button className="btn btn-ghost w-full" disabled={busy || problems.length > 0} onClick={() => submit(true)}>
                    Als Entwurf speichern
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-midnight via-midnight/95 to-transparent px-5 pt-8 pb-[calc(var(--safe-bottom)+16px)]">
        <div className="mx-auto max-w-xl">
          <div className="mb-3 flex items-center justify-between">
            <Rewards xp={rewards.xp} credits={rewards.credits} bond={rewards.bond} compact />
            {problems.length > 0 && <span className="text-xs text-mute">Fehlt: {problems.join(', ')}</span>}
          </div>
          <button className="btn btn-primary w-full !py-4 !text-lg" disabled={busy || problems.length > 0} onClick={() => submit(false)}>
            <Icon name="send" size={19} /> {selfOnly ? 'Mission starten' : 'Mission senden'}
          </button>
        </div>
      </div>

      <LocationPicker
        open={picker}
        initial={place}
        onClose={() => setPicker(false)}
        onPick={(p) => {
          setPlace(p)
          setPicker(false)
        }}
      />
    </motion.div>
  )
}

function RecipientChip({ label, active, onClick, profile }: { label: string; active: boolean; onClick(): void; profile: Parameters<typeof Avatar>[0]['profile'] }) {
  return (
    <button className="flex shrink-0 flex-col items-center gap-1.5" onClick={onClick} aria-pressed={active}>
      <span className="relative">
        <Avatar profile={profile} size={56} ring={active ? '#F498C3' : undefined} className={active ? '' : 'opacity-55 grayscale-[40%]'} />
        {active && (
          <span className="absolute -right-1 -bottom-1 grid h-5 w-5 place-items-center rounded-full bg-pink text-midnight">
            <Icon name="check" size={12} strokeWidth={3.5} />
          </span>
        )}
      </span>
      <span className={`max-w-16 truncate text-xs ${active ? 'text-ink' : 'text-mute'}`}>{label}</span>
    </button>
  )
}

export function LocationPicker({
  open,
  initial,
  onClose,
  onPick,
}: {
  open: boolean
  initial: { lat: number; lng: number; name: string | null } | null
  onClose(): void
  onPick(p: { lat: number; lng: number; name: string | null }): void
}) {
  const s = useSnap()
  const [sel, setSel] = useState(initial)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<GeoResult[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const mapRef = useRef<import('../map/WorldMap').WorldMapHandle>(null)
  const start = initial ?? (s.locations[0] ? { lat: s.locations[0].lat, lng: s.locations[0].lng } : null)
  return (
    <Sheet open={open} onClose={onClose} title="Ort wählen" tall>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr(null)
          try {
            setResults(await geocode(q, sel ?? undefined))
          } catch (x) {
            setErr(x instanceof Error ? x.message : 'Fehler')
          }
        }}
      >
        <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Adresse oder Ort suchen" enterKeyHint="search" aria-label="Ort suchen" />
        <button className="btn btn-ghost !px-4" aria-label="Suchen">
          <Icon name="search" size={18} />
        </button>
      </form>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {results && (
        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
          {results.length === 0 && <p className="text-sm text-mute">Nichts gefunden.</p>}
          {results.map((r, i) => (
            <button
              key={i}
              className="block w-full truncate rounded-xl bg-white/5 px-3 py-2 text-left text-sm"
              onClick={() => {
                setSel({ lat: r.lat, lng: r.lng, name: r.name })
                setResults(null)
                mapRef.current?.flyTo(r.lat, r.lng, 16)
              }}
            >
              <b>{r.name}</b> <span className="text-mute">{r.detail}</span>
            </button>
          ))}
        </div>
      )}
      {s.locations.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {s.locations.map((l) => (
            <button
              key={l.id}
              className="chip"
              onClick={() => {
                setSel({ lat: l.lat, lng: l.lng, name: l.name })
                mapRef.current?.flyTo(l.lat, l.lng, 16)
              }}
            >
              {l.name}
            </button>
          ))}
        </div>
      )}
      <div className="relative mt-3 h-[44dvh] overflow-hidden rounded-2xl">
        {open && (
          <WorldMap
            ref={mapRef}
            flat
            points={[]}
            player={null}
            route={null}
            draft={sel}
            initial={start ? { ...start, zoom: 14 } : undefined}
            onPointClick={() => undefined}
            onTap={(lat, lng) => setSel({ lat, lng, name: null })}
            onLongPress={(lat, lng) => setSel({ lat, lng, name: null })}
          />
        )}
        <button
          className="glass absolute top-3 right-3 grid h-11 w-11 place-items-center rounded-xl"
          aria-label="Aktueller Standort"
          onClick={async () => {
            try {
              const p = await currentPosition()
              setSel({ lat: p.lat, lng: p.lng, name: 'Aktueller Standort' })
              mapRef.current?.flyTo(p.lat, p.lng, 16)
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Standort nicht verfügbar')
            }
          }}
        >
          <Icon name="locate" size={19} />
        </button>
      </div>
      <p className="mt-2 text-xs text-mute">Tippe auf die Karte, um den Zielpunkt zu setzen.</p>
      {sel && (
        <input className="field mt-3" value={sel.name ?? ''} onChange={(e) => setSel({ ...sel, name: e.target.value || null })} placeholder="Name des Ortes (optional)" maxLength={200} aria-label="Name des Ortes" />
      )}
      <button className="btn btn-primary mt-4 w-full" disabled={!sel} onClick={() => sel && onPick(sel)}>
        Ort übernehmen
      </button>
    </Sheet>
  )
}
