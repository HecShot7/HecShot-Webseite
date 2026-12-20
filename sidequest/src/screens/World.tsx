import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { WorldMap, type MapPoint, type WorldMapHandle } from '../map/LazyWorldMap'
import { Hud } from '../components/Hud'
import { StoryPill } from '../components/StoryPill'
import { Icon } from '../components/Icon'
import { DifficultyPips, MISSION_TYPES, MissionGlyph, Rewards, Sheet, STATUS_LABEL, TypeBadge } from '../components/ui'
import { friendsOf, myAssignment, useGame, useSnap } from '../lib/store'
import { geocode, hasLocationConsent, navLinks, reverseGeocode, setLocationConsent, usePosition, type GeoResult } from '../lib/geo'
import { distanceM } from '../game/rules'
import { distance } from '../lib/format'
import { navigate } from '../lib/router'
import type { MissionType, SavedLocationKind } from '../lib/types'
import { sfx } from '../lib/sfx'
import { demoSpots, fetchSpots, type Spot } from '../lib/spots'
import { BUNDLED, BUNDLED_REGIONS } from '../map/style'
import { SPOT } from '../game/spotMeta'
import type { Activity } from '../game/activities'
const SpotActivityList = lazy(() => import('./SpotActivities').then((m) => ({ default: m.SpotActivityList })))
const ActivitySheet = lazy(() => import('./SpotActivities').then((m) => ({ default: m.ActivitySheet })))
import { prefs } from '../lib/prefs'
import { useFace } from '../components/Thumb3D'

const PLACE_STYLE: Record<SavedLocationKind, { color: string; icon: string; label: string }> = {
  favorite: { color: '#F2CE83', icon: 'star', label: 'Lieblingsort' },
  safehouse: { color: '#80D5AF', icon: 'home', label: 'Safehouse' },
  memory: { color: '#F498C3', icon: 'heart', label: 'Erinnerungsort' },
  waypoint: { color: '#A18AFF', icon: 'flag', label: 'Wegpunkt' },
}
const ACTIVE = ['accepted', 'in_progress', 'paused', 'awaiting_confirmation']
type Filter = 'all' | MissionType | 'places' | 'spots'
const TRACK_KEY = 'sq-tracked-mission'

export function World({ visible }: { visible: boolean }) {
  const s = useSnap()
  const face = useFace(s.me.avatar, s.me.look)
  const { act, toast, backend } = useGame()
  const mapRef = useRef<WorldMapHandle>(null)
  const [consent, setConsent] = useState(hasLocationConsent)
  const { pos, error: geoError } = usePosition(visible && consent)
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<string | null>(null)
  const [press, setPress] = useState<{ lat: number; lng: number; name: string | null } | null>(null)
  const [waypoint, setWaypoint] = useState<{ lat: number; lng: number; label: string } | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [navFor, setNavFor] = useState<{ lat: number; lng: number } | null>(null)
  const [tilesDown, setTilesDown] = useState(false)
  const [fog, setFog] = useState(() => localStorage.getItem('sq-fog') === '1')
  const [tracked, setTracked] = useState<string | null>(() => localStorage.getItem(TRACK_KEY))
  const [spots, setSpots] = useState<Spot[]>([])
  const [spotsLoading, setSpotsLoading] = useState(false)
  const [spotActivity, setSpotActivity] = useState<{ a: Activity; spot: Spot } | null>(null)
  const centeredOnPlayer = useRef(false)
  const fitted = useRef(false)

  // ----------------------------------------------------------- map content
  const missionsOnMap = useMemo(
    () =>
      s.missions.filter((m) => {
        if (m.lat == null || m.lng == null || m.status === 'cancelled' || m.status === 'draft') return false
        const mine = myAssignment(m, s.me.id)
        if (mine) return ['available', ...ACTIVE].includes(mine.status)
        return m.creatorId === s.me.id && m.assignments.some((a) => ['available', ...ACTIVE].includes(a.status))
      }),
    [s],
  )
  const points: MapPoint[] = useMemo(() => {
    const out: MapPoint[] = []
    if (filter === 'all' || filter === 'spots') {
      for (const sp of spots) {
        const st = SPOT[sp.cat]
        out.push({ id: `s:${sp.id}`, lat: sp.lat, lng: sp.lng, color: st.color, icon: st.icon, label: `${st.label}: ${sp.name}`, shape: 'spot' })
      }
    }
    if (filter !== 'places' && filter !== 'spots') {
      for (const m of missionsOnMap) {
        if (filter !== 'all' && m.type !== filter) continue
        const a = myAssignment(m, s.me.id)
        const t = MISSION_TYPES[m.type]
        out.push({
          id: `m:${m.id}`,
          lat: m.lat!,
          lng: m.lng!,
          color: t.color,
          icon: t.icon,
          label: `Mission: ${m.title}`,
          shape: 'mission',
          emphasis: !a ? 'dim' : ACTIVE.includes(a.status) ? 'active' : 'normal',
        })
      }
    }
    if (filter === 'all' || filter === 'places') {
      for (const l of s.locations) {
        const st = PLACE_STYLE[l.kind]
        out.push({ id: `l:${l.id}`, lat: l.lat, lng: l.lng, color: st.color, icon: st.icon, label: `${st.label}: ${l.name}`, shape: 'place', emphasis: l.ownerId === s.me.id ? 'normal' : 'dim' })
      }
    }
    return out
  }, [missionsOnMap, s.locations, s.me.id, filter, spots])

  const typesPresent = useMemo(() => [...new Set(missionsOnMap.map((m) => m.type))], [missionsOnMap])

  const trackedMission = useMemo(() => {
    const active = missionsOnMap.filter((m) => {
      const a = myAssignment(m, s.me.id)
      return a && ACTIVE.includes(a.status)
    })
    return active.find((m) => m.id === tracked) ?? active[0] ?? null
  }, [missionsOnMap, tracked, s.me.id])

  const target = waypoint ?? (trackedMission ? { lat: trackedMission.lat!, lng: trackedMission.lng!, label: trackedMission.title } : null)

  // ----------------------------------------------------------- camera
  useEffect(() => {
    if (pos && !centeredOnPlayer.current && visible) {
      centeredOnPlayer.current = true
      fitted.current = true
      mapRef.current?.flyTo(pos.lat, pos.lng, 14.5)
    }
  }, [pos, visible])
  useEffect(() => {
    if (fitted.current || !visible) return
    const pts = points.filter((p) => p.shape === 'mission')
    if (pts.length) {
      fitted.current = true
      window.setTimeout(() => mapRef.current?.fit(pts), 400)
    }
  }, [points, visible])

  // deep link: #/world?lat=..&lng=..
  useEffect(() => {
    const q = new URLSearchParams(location.hash.split('?')[1] ?? '')
    const lat = Number(q.get('lat'))
    const lng = Number(q.get('lng'))
    if (visible && q.get('lat') && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      fitted.current = true
      centeredOnPlayer.current = true
      window.setTimeout(() => mapRef.current?.flyTo(lat, lng, 15.5), 250)
      setPress({ lat, lng, name: q.get('name') })
      history.replaceState(null, '', '#/world')
    }
  }, [visible])

  const enableLocation = () => {
    setLocationConsent(true)
    setConsent(true)
    sfx.tap()
  }
  const locate = () => {
    if (!consent) return enableLocation()
    if (pos) mapRef.current?.flyTo(pos.lat, pos.lng, 15.5)
    else toast({ title: geoError ?? 'Suche GPS-Signal …', tone: geoError ? 'error' : 'info' })
  }

  // optional: load hotspots once when the map is first shown (device preference)
  const autoSpots = useRef(false)
  useEffect(() => {
    if (!visible || autoSpots.current || !prefs().autoHotspots) return
    autoSpots.current = true
    const t = window.setTimeout(() => void loadSpots(), 1600)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const loadSpots = async () => {
    if (spotsLoading) return
    sfx.tap()
    const c = mapRef.current?.center() ?? (pos ? { lat: pos.lat, lng: pos.lng } : null)
    if (!c) return
    setSpotsLoading(true)
    try {
      const found = await fetchSpots(c.lat, c.lng)
      setSpots(found)
      setFilter('all')
      toast({ title: found.length ? `${found.length} Hotspots in der Nähe` : 'Hier gibt es gerade keine Hotspots', body: found.length ? 'Tippe einen an für passende Aufträge.' : 'Verschieb die Karte und versuch es nochmal.', tone: found.length ? 'success' : 'info' })
    } catch (e) {
      if (backend?.kind === 'demo') {
        // demo only: OpenStreetMap unreachable (e.g. sandboxed preview) → well-known real places nearby
        const demo = demoSpots(c.lat, c.lng)
        setSpots(demo.spots)
        fitted.current = true
        mapRef.current?.flyTo(demo.lat, demo.lng, 13.2)
        toast({ title: `Demo-Orte in ${demo.region}`, body: 'OpenStreetMap ist hier nicht erreichbar – im echten Betrieb siehst du Orte in deiner Nähe.', tone: 'info' })
      } else toast({ title: e instanceof Error ? e.message : 'Hotspots gerade nicht erreichbar.', tone: 'error' })
    } finally {
      setSpotsLoading(false)
    }
  }

  const selSpot = selected?.startsWith('s:') ? spots.find((x) => x.id === selected.slice(2)) : null
  const selMission = selected?.startsWith('m:') ? s.missions.find((m) => m.id === selected.slice(2)) : null
  const selPlace = selected?.startsWith('l:') ? s.locations.find((l) => l.id === selected.slice(2)) : null
  const dist = (lat: number, lng: number) => (pos ? distanceM(pos.lat, pos.lng, lat, lng) : null)

  const onLongPress = (lat: number, lng: number) => {
    sfx.open()
    setSelected(null)
    setPress({ lat, lng, name: null })
    void reverseGeocode(lat, lng).then((name) => setPress((p) => (p && p.lat === lat && p.lng === lng ? { ...p, name } : p)))
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-midnight">
      <WorldMap
        ref={mapRef}
        points={points}
        player={pos}
        playerFace={face}
        route={target}
        draft={press}
        onPointClick={(id) => {
          sfx.open()
          setPress(null)
          setSelected(id)
        }}
        onLongPress={onLongPress}
        onTilesError={setTilesDown}
        territory={s.territory}
        fog={fog}
      />
      {/* vignette for the game look */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(130% 90% at 50% 45%, transparent 55%, rgb(19 18 26 / .75))' }} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-midnight/90 to-transparent" />

      {/* HUD */}
      <div className="hud-offset pointer-events-none absolute inset-x-0 top-0 px-4 pt-[calc(var(--safe-top)+12px)] md:max-w-3xl">
        <Hud />
        <StoryPill />
        {trackedMission && (
          <button
            onClick={() => setSelected(`m:${trackedMission.id}`)}
            className="pointer-events-auto mt-3 flex max-w-[85%] items-center gap-2 rounded-r-xl border-l-2 border-pink bg-midnight/70 py-1.5 pr-3 pl-2.5 text-left backdrop-blur"
          >
            <span className="label !text-[0.62rem] !text-pink">Objective</span>
            <span className="truncate text-sm font-semibold">{trackedMission.title}</span>
            {pos && <span className="shrink-0 font-cond text-sm font-bold text-gold">{distance(dist(trackedMission.lat!, trackedMission.lng!)!)}</span>}
          </button>
        )}
        <div className="pointer-events-auto -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="toolbar" aria-label="Filter">
          <button className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            Alle
          </button>
          {typesPresent.map((t) => (
            <button key={t} className="chip" aria-pressed={filter === t} onClick={() => setFilter(filter === t ? 'all' : t)}>
              <span className="h-2 w-2 rotate-45 rounded-[2px]" style={{ background: MISSION_TYPES[t].color }} />
              {MISSION_TYPES[t].label}
            </button>
          ))}
          {spots.length > 0 && (
            <button className="chip" aria-pressed={filter === 'spots'} onClick={() => setFilter(filter === 'spots' ? 'all' : 'spots')}>
              <Icon name="sparkle" size={13} /> Hotspots · {spots.length}
            </button>
          )}
          <button
            className="chip"
            aria-pressed={fog}
            onClick={() => {
              localStorage.setItem('sq-fog', fog ? '0' : '1')
              setFog(!fog)
              const last = s.territory[s.territory.length - 1]
              if (!fog && last) mapRef.current?.flyTo(last[0] * 0.002, last[1] * 0.002, 14)
            }}
            aria-label={`Revier: ${s.territory.length} Blocks aufgedeckt – Nebel ${fog ? 'aus' : 'an'}`}
          >
            <Icon name="flag" size={13} /> Revier · {s.territory.length}
          </button>
          <button className="chip" aria-pressed={filter === 'places'} onClick={() => setFilter(filter === 'places' ? 'all' : 'places')}>
            <Icon name="star" size={13} /> Meine Orte
          </button>
          {BUNDLED &&
            BUNDLED_REGIONS.map((r) => (
              <button key={r.id} className="chip" onClick={() => mapRef.current?.flyTo(r.lat, r.lng, r.zoom)} aria-label={`Karte: ${r.label}`}>
                <Icon name="locate" size={13} /> {r.label}
              </button>
            ))}
        </div>
      </div>

      {/* right controls */}
      <div className="absolute right-4 bottom-[calc(var(--nav-h)+var(--safe-bottom)+92px)] flex flex-col gap-3">
        <button className="glass grid h-12 w-12 place-items-center rounded-2xl" onClick={loadSpots} aria-label="Hotspots in der Nähe laden" title="Hotspots in der Nähe">
          <Icon name="sparkle" className={spotsLoading ? 'animate-spin text-gold' : spots.length ? 'text-gold' : ''} />
        </button>
        <button className="glass grid h-12 w-12 place-items-center rounded-2xl" onClick={() => setSearchOpen(true)} aria-label="Ort suchen">
          <Icon name="search" />
        </button>
        <button className="glass grid h-12 w-12 place-items-center rounded-2xl" onClick={locate} aria-label="Auf meinen Standort zentrieren">
          <Icon name="locate" className={pos ? 'text-violet' : ''} />
        </button>
      </div>

      {/* bottom status strip */}
      <div className="absolute inset-x-4 bottom-[calc(var(--nav-h)+var(--safe-bottom)+16px)] flex flex-col items-start gap-2">
        {tilesDown && (
          <div className="glass flex items-center gap-2 rounded-full px-3 py-1.5 text-xs text-mute">
            <Icon name="wifi_off" size={14} /> Offline-Karte · Missionen laufen weiter
          </div>
        )}
        {!consent ? (
          <button onClick={enableLocation} className="glass flex items-center gap-3 rounded-2xl px-4 py-3 text-left">
            <Icon name="gps" className="text-violet" />
            <span>
              <span className="block text-sm font-semibold">Standort aktivieren</span>
              <span className="block text-xs text-mute">Nur während die Karte offen ist. Kein Tracking im Hintergrund.</span>
            </span>
          </button>
        ) : geoError ? (
          <div className="glass rounded-2xl px-4 py-2 text-xs text-mute">{geoError}</div>
        ) : null}
        {waypoint && (
          <div className="glass flex items-center gap-3 rounded-2xl py-2 pr-2 pl-4">
            <Icon name="flag" size={18} className="text-violet" />
            <span className="max-w-44 truncate text-sm font-semibold">{waypoint.label}</span>
            {pos && <span className="font-cond font-bold text-gold">{distance(dist(waypoint.lat, waypoint.lng)!)}</span>}
            <button className="grid h-8 w-8 place-items-center rounded-xl bg-white/10" onClick={() => setNavFor(waypoint)} aria-label="Navigation starten">
              <Icon name="route" size={16} />
            </button>
            <button className="grid h-8 w-8 place-items-center rounded-xl bg-white/10" onClick={() => setWaypoint(null)} aria-label="Wegpunkt entfernen">
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </div>

      {/* mission sheet */}
      <Sheet open={!!selMission} onClose={() => setSelected(null)}>
        {selMission && (
          <div>
            <div className="flex items-start gap-4">
              <MissionGlyph type={selMission.type} />
              <div className="min-w-0 flex-1">
                <TypeBadge type={selMission.type} />
                <h2 className="display mt-1 text-3xl">{selMission.title}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <DifficultyPips d={selMission.difficulty} />
                  <Rewards xp={selMission.rewardXp} credits={selMission.rewardCredits} bond={selMission.rewardBond} compact />
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-sm text-mute">
              {selMission.placeName && (
                <span className="flex items-center gap-1">
                  <Icon name="pin" size={15} /> {selMission.placeName}
                </span>
              )}
              {pos && <span className="font-cond font-bold text-gold">{distance(dist(selMission.lat!, selMission.lng!)!)} entfernt</span>}
              {(() => {
                const a = myAssignment(selMission, s.me.id)
                return a ? <span>· {STATUS_LABEL[a.status]}</span> : <span>· von dir vergeben</span>
              })()}
            </div>
            {selMission.description && <p className="mt-3 line-clamp-3 text-sm">{selMission.description}</p>}
            <div className="mt-5 grid grid-cols-3 gap-2">
              <button className="btn btn-ghost !px-2" onClick={() => setNavFor({ lat: selMission.lat!, lng: selMission.lng! })}>
                <Icon name="route" size={18} /> Route
              </button>
              <button
                className="btn btn-ghost !px-2"
                onClick={() => {
                  localStorage.setItem(TRACK_KEY, selMission.id)
                  setTracked(selMission.id)
                  setWaypoint(null)
                  setSelected(null)
                  sfx.check()
                }}
              >
                <Icon name="target" size={18} /> Tracken
              </button>
              <button className="btn btn-primary !px-2" onClick={() => navigate(`mission/${selMission.id}`)}>
                Details
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* hotspot sheet */}
      <Sheet open={!!selSpot} onClose={() => setSelected(null)}>
        {selSpot && (
          <div>
            <div className="label flex items-center gap-1.5" style={{ color: SPOT[selSpot.cat].color }}>
              <Icon name={SPOT[selSpot.cat].icon} size={14} /> {SPOT[selSpot.cat].label}
              {selSpot.id.startsWith('demo/') && <span className="text-mute">· Demo-Ort</span>}
            </div>
            <h2 className="display mt-1 text-3xl">{selSpot.name}</h2>
            {pos && <p className="mt-1 font-cond font-bold text-gold">{distance(dist(selSpot.lat, selSpot.lng)!)} entfernt</p>}
            <div className="label mt-5 mb-2">Aufträge für diesen Ort</div>
            <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-white/5" />}>
              <SpotActivityList cat={selSpot.cat} onPick={(a) => { setSpotActivity({ a, spot: selSpot }); setSelected(null) }} />
            </Suspense>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => setNavFor(selSpot)}>
                <Icon name="route" size={18} /> Route
              </button>
              <button
                className="btn btn-ghost"
                onClick={async () => {
                  await act((b) => b.saveLocation({ kind: 'favorite', name: selSpot.name, note: SPOT[selSpot.cat].label, lat: selSpot.lat, lng: selSpot.lng, connectionId: null }), { success: 'Als Lieblingsort gespeichert' })
                }}
              >
                <Icon name="star" size={18} /> Merken
              </button>
              <button className="btn btn-primary col-span-2" onClick={() => navigate(`new?lat=${selSpot.lat}&lng=${selSpot.lng}&place=${encodeURIComponent(selSpot.name)}`)}>
                Eigene Mission hier
              </button>
            </div>
          </div>
        )}
      </Sheet>
      {spotActivity && (
        <Suspense fallback={null}>
          <ActivitySheet
            activity={spotActivity.a}
            place={{ lat: spotActivity.spot.lat, lng: spotActivity.spot.lng, name: spotActivity.spot.name }}
            onClose={() => setSpotActivity(null)}
          />
        </Suspense>
      )}

      {/* place sheet */}
      <Sheet open={!!selPlace} onClose={() => setSelected(null)}>
        {selPlace && (
          <div>
            <div className="label" style={{ color: PLACE_STYLE[selPlace.kind].color }}>
              {PLACE_STYLE[selPlace.kind].label}
              {selPlace.connectionId && ' · gemeinsam'}
            </div>
            <h2 className="display mt-1 text-3xl">{selPlace.name}</h2>
            {selPlace.note && <p className="mt-2 text-sm text-mute">{selPlace.note}</p>}
            {pos && <p className="mt-2 font-cond font-bold text-gold">{distance(dist(selPlace.lat, selPlace.lng)!)} entfernt</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => setNavFor(selPlace)}>
                <Icon name="route" size={18} /> Route
              </button>
              <button className="btn btn-primary" onClick={() => navigate(`new?lat=${selPlace.lat}&lng=${selPlace.lng}&place=${encodeURIComponent(selPlace.name)}`)}>
                Mission hier
              </button>
              {selPlace.ownerId === s.me.id && (
                <button
                  className="btn btn-ghost col-span-2 !text-danger"
                  onClick={async () => {
                    await act((b) => b.deleteLocation(selPlace.id), { success: 'Ort entfernt' })
                    setSelected(null)
                  }}
                >
                  <Icon name="trash" size={18} /> Entfernen
                </button>
              )}
            </div>
          </div>
        )}
      </Sheet>

      <PressSheet
        press={press}
        onClose={() => setPress(null)}
        onWaypoint={(w) => {
          setWaypoint(w)
          setPress(null)
          sfx.check()
        }}
      />
      <SearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        near={pos ?? mapRef.current?.center()}
        onPick={(r) => {
          setSearchOpen(false)
          fitted.current = true
          mapRef.current?.flyTo(r.lat, r.lng, 16)
          setPress({ lat: r.lat, lng: r.lng, name: r.name })
        }}
      />
      <Sheet open={!!navFor} onClose={() => setNavFor(null)} title="Navigation">
        {navFor && (
          <div className="space-y-2">
            <p className="text-sm text-mute">
              Öffnet die Route in einer Navigations-App{pos ? ` · Luftlinie ${distance(dist(navFor.lat, navFor.lng)!)}` : ''}.
            </p>
            {navLinks(navFor.lat, navFor.lng).map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noopener" className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3.5 font-semibold">
                {l.label} <Icon name="chevron" size={18} className="text-mute" />
              </a>
            ))}
          </div>
        )}
      </Sheet>
    </div>
  )
}

function PressSheet({ press, onClose, onWaypoint }: { press: { lat: number; lng: number; name: string | null } | null; onClose(): void; onWaypoint(w: { lat: number; lng: number; label: string }): void }) {
  const s = useSnap()
  const { act } = useGame()
  const [mode, setMode] = useState<SavedLocationKind | null>(null)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [conn, setConn] = useState<string>('')
  const friends = friendsOf(s)
  useEffect(() => {
    setMode(null)
    setNote('')
    setConn('')
  }, [press?.lat, press?.lng])
  useEffect(() => setName(press?.name ?? ''), [press?.name])
  if (!press) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const label = press.name ?? `${press.lat.toFixed(4)}, ${press.lng.toFixed(4)}`
  return (
    <Sheet open={!!press} onClose={onClose}>
      <div className="label">Markierter Ort</div>
      <h2 className="display mt-1 text-2xl">{label}</h2>
      <AnimatePresence mode="wait" initial={false}>
        {!mode ? (
          <motion.div key="opts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 grid grid-cols-2 gap-2">
            <button className="flex flex-col items-start gap-2 rounded-2xl bg-white/5 p-4 text-left" onClick={() => onWaypoint({ lat: press.lat, lng: press.lng, label })}>
              <Icon name="flag" className="text-violet" />
              <span className="font-semibold">Wegpunkt setzen</span>
            </button>
            <button
              className="flex flex-col items-start gap-2 rounded-2xl bg-gradient-to-br from-pink/25 to-sunset/15 p-4 text-left"
              onClick={() => navigate(`new?lat=${press.lat}&lng=${press.lng}${press.name ? `&place=${encodeURIComponent(press.name)}` : ''}`)}
            >
              <Icon name="plus" className="text-pink" />
              <span className="font-semibold">Mission hier</span>
            </button>
            {(['favorite', 'safehouse', 'memory'] as const).map((k) => (
              <button key={k} className="flex flex-col items-start gap-2 rounded-2xl bg-white/5 p-4 text-left" onClick={() => setMode(k)}>
                <Icon name={PLACE_STYLE[k].icon} style={{ color: PLACE_STYLE[k].color }} />
                <span className="font-semibold">{PLACE_STYLE[k].label}</span>
              </button>
            ))}
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              const ok = await act(
                (b) => b.saveLocation({ kind: mode, name: name || label, note, lat: press.lat, lng: press.lng, connectionId: conn || null }),
                { success: `${PLACE_STYLE[mode].label} gespeichert` },
              )
              if (ok !== undefined) onClose()
            }}
          >
            <label className="block">
              <span className="label">Name</span>
              <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={label} maxLength={80} />
            </label>
            <label className="block">
              <span className="label">Notiz</span>
              <input className="field mt-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" maxLength={500} />
            </label>
            {friends.length > 0 && (
              <label className="block">
                <span className="label">Teilen mit</span>
                <select className="field mt-1" value={conn} onChange={(e) => setConn(e.target.value)}>
                  <option value="">Nur ich</option>
                  {friends.map((f) => (
                    <option key={f.connection.id} value={f.connection.id}>
                      {f.profile.playerName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex gap-2 pt-1">
              <button type="button" className="btn btn-ghost flex-1" onClick={() => setMode(null)}>
                Zurück
              </button>
              <button className="btn btn-primary flex-1">Speichern</button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </Sheet>
  )
}

function SearchSheet({ open, onClose, near, onPick }: { open: boolean; onClose(): void; near?: { lat: number; lng: number }; onPick(r: GeoResult): void }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<GeoResult[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const s = useSnap()
  const savedMatches = q.trim().length > 1 ? s.locations.filter((l) => l.name.toLowerCase().includes(q.trim().toLowerCase())) : []
  return (
    <Sheet open={open} onClose={onClose} title="Ort suchen" tall>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (q.trim().length < 2) return
          setBusy(true)
          setErr(null)
          try {
            setResults(await geocode(q.trim(), near))
          } catch (x) {
            setErr(x instanceof Error ? x.message : 'Fehler')
          } finally {
            setBusy(false)
          }
        }}
        className="flex gap-2"
      >
        <input className="field" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Adresse, Ort, Café …" enterKeyHint="search" aria-label="Suchbegriff" />
        <button className="btn btn-primary !px-4" disabled={busy} aria-label="Suchen">
          <Icon name="search" size={18} />
        </button>
      </form>
      <p className="mt-2 text-xs text-mute">Suche über OpenStreetMap Nominatim.</p>
      <div className="mt-4 space-y-2">
        {savedMatches.map((l) => (
          <button key={l.id} className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-left" onClick={() => onPick({ name: l.name, detail: PLACE_STYLE[l.kind].label, lat: l.lat, lng: l.lng })}>
            <Icon name={PLACE_STYLE[l.kind].icon} style={{ color: PLACE_STYLE[l.kind].color }} />
            <span>
              <span className="block font-semibold">{l.name}</span>
              <span className="block text-xs text-mute">{PLACE_STYLE[l.kind].label}</span>
            </span>
          </button>
        ))}
        {busy && <p className="py-6 text-center text-mute">Suche …</p>}
        {err && <p className="py-6 text-center text-danger">{err}</p>}
        {results?.length === 0 && !busy && <p className="py-6 text-center text-mute">Nichts gefunden.</p>}
        {results?.map((r, i) => (
          <button key={i} className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-left" onClick={() => onPick(r)}>
            <Icon name="pin" className="shrink-0 text-pink" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{r.name}</span>
              <span className="block truncate text-xs text-mute">{r.detail}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
