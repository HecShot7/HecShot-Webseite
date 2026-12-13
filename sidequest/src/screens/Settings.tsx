import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { back } from '../lib/router'
import { Icon } from '../components/Icon'
import { Segmented, Toggle, useConfirm } from '../components/ui'
import { hasLocationConsent, setLocationConsent } from '../lib/geo'
import { DEMO_PUSH_KEY, DemoBackend } from '../lib/backend/demo'
import { vapidPublicKey } from '../lib/backend/config'
import { currentSubscription, pushPermission, pushSupport, subscribe, unsubscribe } from '../lib/push'
import type { NotificationPrefKey, UserSettings } from '../lib/types'
import { ATTRIBUTION } from '../map/style'
import { ACCENTS, resetPrefs, setPrefs, usePrefs, type Prefs } from '../lib/prefs'
import { sfx } from '../lib/sfx'

const PREF_LABEL: Record<NotificationPrefKey, string> = {
  mission_new: 'Neue Missionen',
  mission_update: 'Missions-Updates',
  message: 'Nachrichten',
  mission_complete: 'Mission geschafft',
  level_up: 'Level-Aufstieg',
  connection: 'Crew-Anfragen',
  duo_level: 'Duo-Level',
  achievement: 'Erfolge',
}

export function Settings() {
  const s = useSnap()
  const { act, mode, backend, leaveMode, toast } = useGame()
  const confirm = useConfirm()
  const [loc, setLoc] = useState(hasLocationConsent)
  const set = (patch: Partial<UserSettings>) => act((b) => b.updateSettings(patch), { silent: false })
  const blocked = s.connections.filter((c) => c.status === 'blocked')
  const demo = backend instanceof DemoBackend ? backend : null
  const p = usePrefs()
  const pref = <K extends keyof Prefs>(k: K) => (v: Prefs[K]) => setPrefs({ [k]: v } as Partial<Prefs>)

  return (
    <motion.div className="fixed inset-0 z-30 overflow-y-auto bg-midnight" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
      <div className="haze min-h-full">
        <div className="mx-auto max-w-xl px-5 pt-[calc(var(--safe-top)+14px)] pb-24">
          <div className="flex items-center gap-3">
            <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('player')} aria-label="Zurück">
              <Icon name="back" />
            </button>
            <h1 className="display text-4xl">Einstellungen</h1>
          </div>

          {mode === 'demo' && (
            <Group title="Demo-Modus">
              <p className="py-2 text-sm text-mute">
                Alle Daten liegen nur in diesem Browser. Öffne SIDEQUEST in einem zweiten Tab und wechsle dort zu Nova, um beide Seiten des Spiels live zu testen.
              </p>
              <Row
                icon="swap"
                label={demo?.playingAsBot() ? 'Zurück zu deinem Charakter' : 'Als Nova spielen'}
                onClick={() => {
                  demo?.switchPlayer()
                  toast({ title: demo?.playingAsBot() ? 'Du spielst jetzt Nova' : 'Du spielst wieder deinen Charakter', tone: 'info' })
                }}
              />
              <Row
                icon="refresh"
                label="Demo zurücksetzen"
                danger
                onClick={async () => {
                  if (await confirm.ask('Demo zurücksetzen?', 'Alle Demo-Daten in diesem Browser werden gelöscht.', 'Zurücksetzen', true)) {
                    DemoBackend.reset()
                    await leaveMode()
                  }
                }}
              />
            </Group>
          )}

          <Group title="Darstellung">
            <Field label="Akzentfarbe" hint="Buttons, Markierungen und Highlights">
              <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Akzentfarbe">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    role="radio"
                    aria-checked={p.accent === a.id}
                    aria-label={a.label}
                    title={a.label}
                    onClick={() => setPrefs({ accent: a.id })}
                    className={`h-9 w-9 rounded-full transition ${p.accent === a.id ? 'ring-2 ring-ink ring-offset-2 ring-offset-asphalt' : ''}`}
                    style={{ background: a.color, boxShadow: `0 0 14px ${a.color}66` }}
                  />
                ))}
              </div>
            </Field>
            <Field label="Textgröße">
              <Segmented ariaLabel="Textgröße" value={p.textSize} onChange={pref('textSize')} options={[{ value: 'sm', label: 'Klein' }, { value: 'md', label: 'Normal' }, { value: 'lg', label: 'Groß' }, { value: 'xl', label: 'XL' }]} />
            </Field>
            <Toggle label="Hoher Kontrast" hint="Hellere Nebentexte und deutlichere Ränder" checked={p.contrast} onChange={pref('contrast')} />
            <Toggle label="Neon-Glow" hint="Leuchtende Schriften und Schatten" checked={p.glow} onChange={pref('glow')} />
            <Toggle label="Sunset-Atmosphäre" hint="Farbverlauf im Hintergrund der Screens" checked={p.atmosphere} onChange={pref('atmosphere')} />
            <Toggle label="Reduzierte Bewegung" hint="Weniger Animationen – gilt für deinen Account" checked={s.settings.reducedMotion} onChange={(v) => set({ reducedMotion: v })} />
          </Group>

          <Group title="Start & Spiel">
            <Field label="Startbildschirm" hint="Womit SIDEQUEST beim Öffnen startet">
              <Segmented
                ariaLabel="Startbildschirm"
                value={p.startScreen}
                onChange={pref('startScreen')}
                options={[{ value: 'world', label: 'Welt' }, { value: 'quests', label: 'Quests' }, { value: 'phone', label: 'Phone' }, { value: 'crew', label: 'Crew' }, { value: 'player', label: 'Ich' }]}
              />
            </Field>
            <Field label="Mission-Complete-Animation">
              <Segmented ariaLabel="Animation" value={p.celebration} onChange={pref('celebration')} options={[{ value: 'full', label: 'Volle Show' }, { value: 'short', label: 'Kurz' }]} />
            </Field>
            <Toggle label="Vor dem Abschließen nachfragen" hint="Schutz vor versehentlichem Abschließen" checked={p.confirmComplete} onChange={pref('confirmComplete')} />
            <Toggle label="Tageslimit anzeigen" hint="XP-Limit für eigene Aufgaben im Quest-Log" checked={p.showCaps} onChange={pref('showCaps')} />
            <Toggle label="Auftragsbrett: nur Solo-Aufträge" hint="Startet gefiltert auf Aufträge, die du allein machen kannst" checked={p.boardSolo} onChange={pref('boardSolo')} />
          </Group>

          <Group title="Karte">
            <Toggle label="3D-Perspektive" hint="Geneigte Karte im GTA-Look" checked={p.mapPitch} onChange={pref('mapPitch')} />
            <Toggle label="Karte drehen" hint="Mit zwei Fingern drehen" checked={p.mapRotate} onChange={pref('mapRotate')} />
            <Toggle label="3D-Gebäude" checked={p.mapBuildings} onChange={pref('mapBuildings')} />
            <Toggle label="Straßen- & Ortsnamen" checked={p.mapLabels} onChange={pref('mapLabels')} />
            <Field label={`Kartenhelligkeit · ${Math.round(p.mapBrightness * 100)} %`}>
              <input type="range" min={0.6} max={1.4} step={0.05} value={p.mapBrightness} onChange={(e) => setPrefs({ mapBrightness: Number(e.target.value) })} className="w-full accent-pink" aria-label="Kartenhelligkeit" />
            </Field>
            <Toggle
              label="Hotspots automatisch laden"
              hint="Beim Öffnen der Karte – dabei wird der Kartenausschnitt an OpenStreetMap Overpass gesendet"
              checked={p.autoHotspots}
              onChange={pref('autoHotspots')}
            />
          </Group>

          <Group title="Sound & Haptik">
            <Toggle label="Soundeffekte" checked={s.settings.sound} onChange={(v) => set({ sound: v })} />
            <Field label={`Lautstärke · ${Math.round(p.volume * 100)} %`}>
              <div className={`flex items-center gap-3 ${s.settings.sound ? '' : 'pointer-events-none opacity-40'}`}>
                <input type="range" min={0.1} max={1} step={0.05} value={p.volume} onChange={(e) => setPrefs({ volume: Number(e.target.value) })} className="flex-1 accent-pink" aria-label="Lautstärke" />
                <button className="chip" onClick={() => sfx.coin()}>
                  <Icon name="volume" size={14} /> Test
                </button>
              </div>
            </Field>
            <Toggle label="Haptisches Feedback" hint="Vibration, sofern das Gerät es unterstützt" checked={s.settings.haptics} onChange={(v) => set({ haptics: v })} />
          </Group>

          <Group title="Einheiten & Zeit">
            <Field label="Entfernungen">
              <Segmented ariaLabel="Entfernungen" value={p.units} onChange={pref('units')} options={[{ value: 'km', label: 'Meter / km' }, { value: 'mi', label: 'Fuß / Meilen' }]} />
            </Field>
            <Field label="Uhrzeit">
              <Segmented ariaLabel="Uhrzeit" value={p.clock24 ? '24' : '12'} onChange={(v) => setPrefs({ clock24: v === '24' })} options={[{ value: '24', label: '24 h' }, { value: '12', label: '12 h (AM/PM)' }]} />
            </Field>
            <div className="flex items-center justify-between py-3 text-sm">
              <span className="font-medium">Zeitzone</span>
              <span className="text-mute">{s.settings.timezone} · automatisch</span>
            </div>
          </Group>

          <Group title="Benachrichtigungen">
            <Toggle label="Benachrichtigungen" hint="Hinweise im Spiel – komplett aus, wenn deaktiviert" checked={s.settings.notificationsEnabled} onChange={(v) => set({ notificationsEnabled: v })} />
            <div className={s.settings.notificationsEnabled ? '' : 'pointer-events-none opacity-40'}>
              <PushCard />
              {(Object.keys(PREF_LABEL) as NotificationPrefKey[]).map((k) => (
                <Toggle key={k} label={PREF_LABEL[k]} checked={s.settings.notificationPrefs[k] ?? true} onChange={(v) => set({ notificationPrefs: { ...s.settings.notificationPrefs, [k]: v } })} />
              ))}
              <div className="py-3">
                <div className="font-medium">Ruhezeiten</div>
                <div className="mt-2 flex items-center gap-2">
                  <input type="time" className="field" value={s.settings.quietStart ?? ''} onChange={(e) => set({ quietStart: e.target.value || null })} aria-label="Ruhezeit Beginn" />
                  <span className="text-mute">bis</span>
                  <input type="time" className="field" value={s.settings.quietEnd ?? ''} onChange={(e) => set({ quietEnd: e.target.value || null })} aria-label="Ruhezeit Ende" />
                </div>
              </div>
            </div>
          </Group>

          <Group title="Privatsphäre">
            <Toggle
              label="Standort auf der Karte"
              hint="Nur während die Karte geöffnet ist. Andere sehen deinen Standort nur, wenn du ihn aktiv im Chat teilst."
              checked={loc}
              onChange={(v) => {
                setLocationConsent(v)
                setLoc(v)
              }}
            />
            <Toggle
              label="Per Spieler-Code auffindbar"
              hint="Aus: Niemand kann dir eine Crew-Anfrage schicken – du selbst kannst weiterhin andere einladen"
              checked={s.settings.discoverable !== false}
              onChange={(v) => set({ discoverable: v })}
            />
            <Toggle
              label="Missionen von der Crew empfangen"
              hint="Aus: Deine Crew kann dir keine neuen Missionen schicken. Eigene Missionen gehen weiter."
              checked={s.settings.acceptMissions !== false}
              onChange={(v) => set({ acceptMissions: v })}
            />
            <Row icon="refresh" label="Spieler-Code neu erzeugen" onClick={() => act((b) => b.regenerateInviteCode(), { success: 'Neuer Code erstellt – der alte gilt nicht mehr' })} />
            {blocked.length > 0 && (
              <div className="py-2">
                <div className="font-medium">Blockierte Spieler</div>
                {blocked.map((b, i) => (
                  <div key={b.id} className="mt-2 flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-sm">
                    <span>Blockierter Spieler {i + 1}</span>
                    <button className="text-pink" onClick={() => act((x) => x.unblockUser(b.otherId), { success: 'Blockierung aufgehoben' })}>
                      Aufheben
                    </button>
                  </div>
                ))}
              </div>
            )}
            <Row
              icon="download"
              label="Meine Daten exportieren"
              onClick={async () => {
                const data = await act((b) => b.exportData())
                if (!data) return
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
                const a = document.createElement('a')
                a.href = URL.createObjectURL(blob)
                a.download = `sidequest-export-${new Date().toISOString().slice(0, 10)}.json`
                a.click()
                URL.revokeObjectURL(a.href)
              }}
            />
            <Row
              icon="trash"
              label="Account löschen"
              danger
              onClick={async () => {
                if (await confirm.ask('Account endgültig löschen?', 'Profil, Missionen, Nachrichten, Bilder und Fortschritt werden gelöscht. Das kann nicht rückgängig gemacht werden.', 'Endgültig löschen', true)) {
                  const ok = await act((b) => b.deleteAccount())
                  if (ok !== undefined) await leaveMode()
                }
              }}
            />
          </Group>

          <Group title="Dieses Gerät">
            <p className="py-2 text-sm text-mute">Darstellung, Karte, Lautstärke, Einheiten und Spiel-Optionen werden nur auf diesem Gerät gespeichert.</p>
            <Row
              icon="refresh"
              label="Geräte-Einstellungen zurücksetzen"
              onClick={async () => {
                if (await confirm.ask('Zurücksetzen?', 'Alle Geräte-Einstellungen gehen auf Standard zurück.', 'Zurücksetzen')) {
                  resetPrefs()
                  toast({ title: 'Geräte-Einstellungen zurückgesetzt', tone: 'success' })
                }
              }}
            />
          </Group>

          <Group title="Session">
            <Row icon="logout" label={mode === 'demo' ? 'Demo verlassen' : 'Abmelden'} onClick={() => leaveMode()} />
          </Group>

          <div className="mt-8 space-y-2 text-xs text-mute">
            <p>SIDEQUEST · Your World. Your Story. Your Game.</p>
            <p>Credits sind virtuell, haben keinen Geldwert und begründen keine Verpflichtungen.</p>
            <p>
              Karte: <span dangerouslySetInnerHTML={{ __html: ATTRIBUTION }} />. Suche: OpenStreetMap Nominatim. Hotspots: OpenStreetMap Overpass – nur auf Knopfdruck, gesendet wird nur der Kartenausschnitt.
            </p>
          </div>
        </div>
      </div>
      {confirm.node}
    </motion.div>
  )
}

/** Web Push on this device: on/off, a test push, and honest hints where it can't work. */
function PushCard() {
  const { backend, mode, toast } = useGame()
  const demo = mode === 'demo'
  const support = pushSupport()
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [perm, setPerm] = useState(pushPermission)

  useEffect(() => {
    if (support !== 'ok') return setOn(false)
    if (demo) return setOn(!!localStorage.getItem(DEMO_PUSH_KEY) && pushPermission() === 'granted')
    void currentSubscription().then((sub) => setOn(!!sub))
  }, [demo, support])

  const run = async (fn: () => Promise<void>) => {
    if (busy || !backend) return
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : 'Hat nicht geklappt', tone: 'error' })
    } finally {
      setPerm(pushPermission())
      setBusy(false)
    }
  }
  const toggle = (v: boolean) =>
    run(async () => {
      if (v) {
        if (!demo && !vapidPublicKey()) throw new Error('Push ist für diese Installation noch nicht eingerichtet')
        await backend!.registerPush(await subscribe(demo ? '' : vapidPublicKey()))
        setOn(true)
        toast({ title: 'Push ist an', body: 'Du bekommst Missionen, Nachrichten und Erfolge auf den Sperrbildschirm.', tone: 'success' })
      } else {
        const endpoint = demo ? localStorage.getItem(DEMO_PUSH_KEY) : await unsubscribe()
        if (endpoint) await backend!.unregisterPush(endpoint)
        setOn(false)
      }
    })
  const test = () =>
    run(async () => {
      const n = await backend!.sendTestPush()
      toast({ title: demo ? 'Test-Push gesendet' : `Test-Push an ${n} ${n === 1 ? 'Gerät' : 'Geräte'} unterwegs`, tone: 'info' })
    })

  const hint =
    support === 'ios-install'
      ? 'Auf iPhone und iPad: erst über „Teilen → Zum Home-Bildschirm“ installieren, dann hier einschalten.'
      : support === 'frame'
        ? 'In dieser Vorschau nicht verfügbar – öffne SIDEQUEST direkt im Browser.'
        : support === 'unsupported'
          ? 'Dieser Browser unterstützt keine Push-Nachrichten.'
          : perm === 'denied' && !on
            ? 'Im Browser blockiert – erlaube Benachrichtigungen in den Website-Einstellungen.'
            : demo
              ? 'Demo: Benachrichtigungen kommen lokal von diesem Browser, nicht von einem Server.'
              : 'Auf den Sperrbildschirm, auch wenn SIDEQUEST zu ist. Ruhezeiten und die Schalter unten gelten.'

  return (
    <div className="py-1">
      <div className={support === 'ok' && !busy ? '' : 'pointer-events-none opacity-60'}>
        <Toggle label="Push auf diesem Gerät" hint={hint} checked={!!on} onChange={(v) => void toggle(v)} />
      </div>
      {on && (
        <button className="btn btn-ghost mb-3 w-full" disabled={busy} onClick={() => void test()}>
          <Icon name="bell" size={17} /> Test-Push senden
        </button>
      )}
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="label mb-2 px-1">{title}</h2>
      <div className="panel divide-y divide-white/5 rounded-[22px] px-4">{children}</div>
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="py-3">
      <div className="font-medium">{label}</div>
      {hint && <div className="text-sm text-mute">{hint}</div>}
      <div className="mt-2.5">{children}</div>
    </div>
  )
}

function Row({ icon, label, onClick, danger }: { icon: string; label: string; onClick(): void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 py-3.5 text-left font-medium ${danger ? 'text-danger' : ''}`}>
      <Icon name={icon} size={19} /> <span className="flex-1">{label}</span> <Icon name="chevron" size={16} className="text-mute" />
    </button>
  )
}
