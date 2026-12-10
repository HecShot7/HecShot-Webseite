import { useState } from 'react'
import { motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { back } from '../lib/router'
import { Icon } from '../components/Icon'
import { Toggle, useConfirm } from '../components/ui'
import { hasLocationConsent, setLocationConsent } from '../lib/geo'
import { DemoBackend } from '../lib/backend/demo'
import type { NotificationPrefKey, UserSettings } from '../lib/types'
import { ATTRIBUTION } from '../map/style'

const PREF_LABEL: Record<NotificationPrefKey, string> = {
  mission_new: 'New Mission Available',
  mission_update: 'Missions-Updates',
  message: 'Incoming Message',
  mission_complete: 'Mission Complete',
  level_up: 'Level Up',
  connection: 'Crew-Anfragen',
  duo_level: 'Duo Level Increased',
}

export function Settings() {
  const s = useSnap()
  const { act, mode, backend, leaveMode, toast } = useGame()
  const confirm = useConfirm()
  const [loc, setLoc] = useState(hasLocationConsent)
  const set = (patch: Partial<UserSettings>) => act((b) => b.updateSettings(patch), { silent: false })
  const blocked = s.connections.filter((c) => c.status === 'blocked')
  const demo = backend instanceof DemoBackend ? backend : null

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

          <Group title="Feedback">
            <Toggle label="Soundeffekte" checked={s.settings.sound} onChange={(v) => set({ sound: v })} />
            <Toggle label="Haptisches Feedback" hint="Vibration, sofern das Gerät es unterstützt" checked={s.settings.haptics} onChange={(v) => set({ haptics: v })} />
            <Toggle label="Reduzierte Bewegung" hint="Weniger Animationen" checked={s.settings.reducedMotion} onChange={(v) => set({ reducedMotion: v })} />
          </Group>

          <Group title="Benachrichtigungen">
            <Toggle label="Benachrichtigungen" hint="Hinweise im Spiel – komplett aus, wenn deaktiviert" checked={s.settings.notificationsEnabled} onChange={(v) => set({ notificationsEnabled: v })} />
            <div className={s.settings.notificationsEnabled ? '' : 'pointer-events-none opacity-40'}>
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

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="label mb-2 px-1">{title}</h2>
      <div className="panel divide-y divide-white/5 rounded-[22px] px-4">{children}</div>
    </section>
  )
}

function Row({ icon, label, onClick, danger }: { icon: string; label: string; onClick(): void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 py-3.5 text-left font-medium ${danger ? 'text-danger' : ''}`}>
      <Icon name={icon} size={19} /> <span className="flex-1">{label}</span> <Icon name="chevron" size={16} className="text-mute" />
    </button>
  )
}
