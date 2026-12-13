import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { navigate, useRoute } from '../lib/router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { Bar, Empty, Header, Sheet, useConfirm } from '../components/ui'
import { duoProgress, duoRankForLevel } from '../game/rules'
import type { Connection, ConnectionType } from '../lib/types'
import { DEMO_BOT_CODE } from '../lib/backend/demo'
import { timeAgo } from '../lib/format'
import { sfx } from '../lib/sfx'
import { ACHIEVEMENT, TIER_COLOR } from '../game/achievements'
import { CoupCard } from '../components/CoupCard'

export const CONNECTION_LABEL: Record<ConnectionType, string> = { partner: 'Partner', friend: 'Freunde', family: 'Familie', crew: 'Crew' }

export function inviteLink(code: string) {
  return `${location.origin}${location.pathname}#/crew?code=${code}`
}

export function Crew() {
  const s = useSnap()
  const { act, mode, toast } = useGame()
  const route = useRoute()
  const [code, setCode] = useState(route.query.get('code') ?? '')
  const [type, setType] = useState<ConnectionType>('friend')
  const [detail, setDetail] = useState<Connection | null>(null)
  const me = s.me.id
  const incoming = s.connections.filter((c) => c.status === 'pending' && c.addresseeId === me)
  const outgoing = s.connections.filter((c) => c.status === 'pending' && c.requesterId === me)
  const accepted = s.connections.filter((c) => c.status === 'accepted').sort((a, b) => b.bondPoints - a.bondPoints)

  useEffect(() => {
    const c = route.query.get('code')
    if (c) setCode(c)
  }, [route.query])

  const share = async () => {
    const url = inviteLink(s.me.inviteCode)
    const text = `Spiel mit mir SIDEQUEST – mein Crew-Code: ${s.me.inviteCode}`
    if (navigator.share) {
      try {
        await navigator.share({ title: 'SIDEQUEST', text, url })
        return
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard?.writeText(`${text}\n${url}`)
    toast({ title: 'Einladungslink kopiert', tone: 'success' })
  }

  return (
    <div className="screen haze">
      <Header kicker="Verbindungen" title="Crew" />
      <div className="space-y-6 px-4">
        <CoupCard />
        {/* invite */}
        <div className="panel relative overflow-hidden rounded-[26px] p-5">
          <div className="absolute -top-16 -right-10 h-40 w-40 rounded-full bg-pink/20 blur-3xl" />
          <div className="label">Dein Crew-Code</div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <button
              className="display text-5xl tracking-[0.18em] text-glow"
              onClick={async () => {
                await navigator.clipboard?.writeText(s.me.inviteCode)
                toast({ title: 'Code kopiert', tone: 'success' })
              }}
              aria-label={`Code ${s.me.inviteCode} kopieren`}
            >
              {s.me.inviteCode}
            </button>
            <button className="grid h-10 w-10 place-items-center rounded-full bg-white/5 text-mute" onClick={() => act((b) => b.regenerateInviteCode(), { success: 'Neuer Code erstellt' })} aria-label="Neuen Code erzeugen">
              <Icon name="refresh" size={18} />
            </button>
          </div>
          <button className="btn btn-primary mt-4 w-full" onClick={share}>
            <Icon name="share" size={18} /> Einladung teilen
          </button>
          <p className="mt-3 text-xs text-mute">Verbindungen entstehen nur, wenn beide Seiten bestätigen. Dein Profil ist nicht öffentlich.</p>
        </div>

        {/* enter code */}
        <form
          className="panel rounded-[26px] p-5"
          onSubmit={async (e) => {
            e.preventDefault()
            const r = await act((b) => b.requestConnection(code, type))
            if (r) {
              sfx.mission()
              toast({ title: r === 'accepted' ? 'Verbunden!' : 'Anfrage gesendet', body: r === 'pending' ? 'Sobald sie bestätigt wird, seid ihr verbunden.' : undefined, tone: 'success' })
              setCode('')
              if (route.query.get('code')) navigate('crew', { replace: true })
            }
          }}
        >
          <div className="label">Spieler hinzufügen</div>
          <input
            className="field mt-2 !text-center font-display !text-2xl tracking-[0.3em] uppercase"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="CODE"
            aria-label="Crew-Code"
            autoComplete="off"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(CONNECTION_LABEL) as ConnectionType[]).map((t) => (
              <button type="button" key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>
                {CONNECTION_LABEL[t]}
              </button>
            ))}
          </div>
          <button className="btn btn-violet mt-4 w-full" disabled={code.length < 6}>
            Anfrage senden
          </button>
          {mode === 'demo' && !accepted.some((c) => s.profiles[c.otherId]?.isDemoBot) && (
            <p className="mt-3 text-xs text-gold">
              Demo: Gib <b>{DEMO_BOT_CODE}</b> ein, um dich mit der Demo-Partnerin Nova zu verbinden.
            </p>
          )}
        </form>

        {incoming.length > 0 && (
          <section>
            <h2 className="label mb-2.5 px-1 !text-pink">Anfragen</h2>
            <div className="space-y-2">
              {incoming.map((c) => {
                const p = s.profiles[c.otherId]
                return (
                  <div key={c.id} className="flex items-center gap-3 rounded-[20px] bg-pink/10 p-3">
                    {p && <Avatar profile={p} size={46} />}
                    <div className="flex-1">
                      <div className="font-semibold">{p?.playerName}</div>
                      <div className="text-xs text-mute">
                        möchte sich als {CONNECTION_LABEL[c.type]} verbinden · {timeAgo(c.createdAt)}
                      </div>
                    </div>
                    <button className="grid h-10 w-10 place-items-center rounded-full bg-white/5" onClick={() => act((b) => b.respondConnection(c.id, false))} aria-label="Ablehnen">
                      <Icon name="close" size={18} />
                    </button>
                    <button className="grid h-10 w-10 place-items-center rounded-full bg-success text-midnight" onClick={() => act((b) => b.respondConnection(c.id, true), { success: 'Verbunden!' })} aria-label="Annehmen">
                      <Icon name="check" size={18} strokeWidth={3} />
                    </button>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        <section>
          <h2 className="label mb-2.5 px-1">Deine Crew</h2>
          {accepted.length === 0 ? (
            <Empty icon="crew" title="Solo-Run" text="Das Spiel funktioniert auch alleine. Mit einer Crew könnt ihr euch Missionen schicken und gemeinsam leveln." />
          ) : (
            <div className="space-y-3">
              {accepted.map((c) => (
                <DuoCard key={c.id} c={c} onOpen={() => setDetail(c)} />
              ))}
            </div>
          )}
        </section>

        {outgoing.length > 0 && (
          <section>
            <h2 className="label mb-2.5 px-1">Gesendet</h2>
            {outgoing.map((c) => {
              const p = s.profiles[c.otherId]
              return (
                <div key={c.id} className="flex items-center gap-3 rounded-[20px] bg-white/[.03] p-3">
                  {p && <Avatar profile={p} size={40} />}
                  <div className="flex-1 text-sm">
                    <b>{p?.playerName}</b> <span className="text-mute">· wartet auf Bestätigung</span>
                  </div>
                  <button className="text-sm text-mute" onClick={() => act((b) => b.removeConnection(c.id))}>
                    Zurückziehen
                  </button>
                </div>
              )
            })}
          </section>
        )}
      </div>
      <DuoSheet c={detail} onClose={() => setDetail(null)} />
    </div>
  )
}

function DuoCard({ c, onOpen }: { c: Connection; onOpen(): void }) {
  const s = useSnap()
  const { backend } = useGame()
  const p = s.profiles[c.otherId]
  const dp = duoProgress(c.bondPoints, backend?.config)
  if (!p) return null
  return (
    <motion.button layout onClick={onOpen} className="relative w-full overflow-hidden rounded-[24px] border border-white/[.07] bg-asphalt/80 p-4 text-left">
      <div className="absolute -bottom-20 -left-10 h-40 w-60 rounded-full bg-violet/15 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <div className="flex -space-x-4">
          <Avatar profile={s.me} size={52} className="ring-2 ring-asphalt" />
          <Avatar profile={p} size={52} className="ring-2 ring-asphalt" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-lg font-semibold">{p.playerName}</span>
            <span className="label !text-[0.6rem]">{CONNECTION_LABEL[c.type]}</span>
            {p.isDemoBot && <span className="label !text-[0.6rem] !text-gold">Demo</span>}
          </div>
          <div className="label mt-0.5 !text-violet">
            {duoRankForLevel(dp.level, backend?.config)}
            {p.title && ACHIEVEMENT[p.title]?.title && (
              <span style={{ color: TIER_COLOR[ACHIEVEMENT[p.title].tier] }}> · {ACHIEVEMENT[p.title].title}</span>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="label !text-[0.6rem]">Duo-Lvl</div>
          <div className="display text-3xl text-pink">{dp.level}</div>
        </div>
      </div>
      <div className="relative mt-3 flex items-center gap-3">
        <Bar value={dp.into / dp.need} color="var(--color-pink)" className="flex-1" />
        <span className="font-cond text-xs font-bold text-mute">
          {dp.into}/{dp.need} Respekt
        </span>
      </div>
      <div className="relative mt-3 flex gap-2">
        <span className="chip !text-[0.7rem]">
          <Icon name="quests" size={12} /> {c.sharedMissions} gemeinsam
        </span>
        <span className="chip !text-[0.7rem]">
          <Icon name="bond" size={12} /> {c.bondPoints} Respekt
        </span>
      </div>
    </motion.button>
  )
}

function DuoSheet({ c, onClose }: { c: Connection | null; onClose(): void }) {
  const s = useSnap()
  const { act, backend } = useGame()
  const confirm = useConfirm()
  const p = c ? s.profiles[c.otherId] : undefined
  if (!c || !p) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const dp = duoProgress(c.bondPoints, backend?.config)
  const shared = s.missions.filter(
    (m) =>
      (m.creatorId === p.id && m.assignments.some((a) => a.assigneeId === s.me.id && a.status === 'completed')) ||
      (m.creatorId === s.me.id && m.assignments.some((a) => a.assigneeId === p.id && a.status === 'completed')),
  )
  const places = s.locations.filter((l) => l.connectionId === c.id)
  const nextRank = backend?.config.duoRanks.find((r) => r.minLevel > dp.level)
  return (
    <Sheet open onClose={onClose} tall>
      <div className="text-center">
        <div className="flex justify-center -space-x-5">
          <Avatar profile={s.me} size={84} className="ring-4 ring-asphalt" />
          <Avatar profile={p} size={84} className="ring-4 ring-asphalt" />
        </div>
        <div className="label mt-4 !text-violet">{duoRankForLevel(dp.level, backend?.config)}</div>
        <h2 className="display mt-1 text-4xl">
          Du & {p.playerName}
        </h2>
        <div className="mx-auto mt-4 max-w-xs">
          <div className="flex justify-between text-xs text-mute">
            <span>Duo-Level {dp.level}</span>
            <span>{nextRank ? `${nextRank.name} ab Lvl ${nextRank.minLevel}` : 'Max Rang'}</span>
          </div>
          <Bar value={dp.into / dp.need} color="var(--color-pink)" className="mt-1.5" height={8} />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2 text-center">
        <Box n={c.bondPoints} l="Respekt" />
        <Box n={c.sharedMissions} l="Missionen" />
        <Box n={places.length} l="Orte" />
      </div>
      <p className="mt-3 text-center text-xs text-mute">Respekt zeigt, was ihr gemeinsam erlebt habt – keine Bewertung eurer Beziehung.</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          className="btn btn-ghost"
          onClick={async () => {
            const id = await act((b) => b.openConversation(p.id))
            if (id) navigate(`chat/${id}`)
          }}
        >
          <Icon name="phone" size={18} /> Chat
        </button>
        <button className="btn btn-primary" onClick={() => navigate(`new?to=${p.id}`)}>
          <Icon name="quests" size={18} /> Mission
        </button>
      </div>
      {shared.length > 0 && (
        <div className="mt-6">
          <div className="label mb-2">Gemeinsam geschafft</div>
          <div className="space-y-1.5">
            {shared.slice(0, 8).map((m) => (
              <button key={m.id} className="flex w-full items-center gap-2 rounded-xl bg-white/[.04] px-3 py-2.5 text-left text-sm" onClick={() => navigate(`mission/${m.id}`)}>
                <Icon name="check" size={15} className="text-success" /> <span className="flex-1 truncate">{m.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {places.length > 0 && (
        <div className="mt-6">
          <div className="label mb-2">Gemeinsame Orte</div>
          <div className="flex flex-wrap gap-2">
            {places.map((l) => (
              <button key={l.id} className="chip" onClick={() => navigate(`world?lat=${l.lat}&lng=${l.lng}&name=${encodeURIComponent(l.name)}`)}>
                <Icon name="heart" size={12} /> {l.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-6">
        <div className="label mb-2">Verbindungstyp</div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CONNECTION_LABEL) as ConnectionType[]).map((t) => (
            <button key={t} className="chip" aria-pressed={c.type === t} onClick={() => act((b) => b.updateConnectionType(c.id, t))}>
              {CONNECTION_LABEL[t]}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-8 flex gap-4 border-t border-white/5 pt-4">
        <button
          className="label flex items-center gap-1.5"
          onClick={async () => {
            if (await confirm.ask('Verbindung entfernen?', `Ihr seid danach nicht mehr verbunden. Euer gemeinsamer Fortschritt mit ${p.playerName} wird gelöscht.`, 'Entfernen', true)) {
              await act((b) => b.removeConnection(c.id), { success: 'Verbindung entfernt' })
              onClose()
            }
          }}
        >
          <Icon name="close" size={14} /> Entfernen
        </button>
        <button
          className="label flex items-center gap-1.5 !text-danger"
          onClick={async () => {
            if (await confirm.ask(`${p.playerName} blockieren?`, 'Ihr könnt euch keine Nachrichten oder Missionen mehr senden. Offene Missionen werden ohne Nachteile beendet.', 'Blockieren', true)) {
              await act((b) => b.blockUser(p.id), { success: 'Blockiert' })
              onClose()
            }
          }}
        >
          <Icon name="block" size={14} /> Blockieren
        </button>
      </div>
      {confirm.node}
    </Sheet>
  )
}

function Box({ n, l }: { n: number; l: string }) {
  return (
    <div className="rounded-2xl bg-white/[.04] py-3">
      <div className="display text-3xl">{n}</div>
      <div className="label !text-[0.6rem]">{l}</div>
    </div>
  )
}
