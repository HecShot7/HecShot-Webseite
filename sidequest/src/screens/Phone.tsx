import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { friendsOf, myAssignment, useGame, useSnap } from '../lib/store'
import { back, navigate, useRoute } from '../lib/router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { DifficultyPips, Empty, MISSION_TYPES, MissionGlyph, Rewards, Segmented, Sheet, STATUS_LABEL } from '../components/ui'
import { clock, timeAgo } from '../lib/format'
import { currentPosition } from '../lib/geo'
import type { Conversation, Message } from '../lib/types'
import type { OutgoingMessage } from '../lib/backend/types'
import { sfx } from '../lib/sfx'

/** The phone chrome: full-screen on phones, a device frame on large screens. */
export function PhoneFrame({ children, title, left, right }: { children: ReactNode; title?: ReactNode; left?: ReactNode; right?: ReactNode }) {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(t)
  }, [])
  return (
    <div className="absolute inset-0 md:grid md:place-items-center md:bg-[radial-gradient(70%_60%_at_50%_30%,#2a2147,transparent),var(--color-midnight)] md:p-6">
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#16141f] md:h-[min(880px,calc(100dvh-120px))] md:w-[420px] md:rounded-[52px] md:border-[10px] md:border-[#0b0a10] md:shadow-[0_0_0_2px_#2f2c3d,0_40px_120px_-20px_rgb(244_152_195/.35)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(90%_100%_at_70%_0%,rgb(255_173_118/.18),transparent_70%)]" />
        <div className="relative flex items-center justify-between px-6 pt-[calc(var(--safe-top)+8px)] pb-1 font-cond text-sm font-semibold tracking-wider text-mute">
          <span>{now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
          <span className="label !text-[0.6rem] !tracking-[.3em] !text-pink">SQ·OS</span>
          <span className="flex items-center gap-1">
            <span className="flex items-end gap-[2px]">
              {[4, 6, 8, 10].map((h) => (
                <span key={h} className="w-[3px] rounded-sm bg-mute" style={{ height: h }} />
              ))}
            </span>
          </span>
        </div>
        {(title || left || right) && (
          <div className="relative flex items-center gap-3 px-4 pt-2 pb-3">
            {left}
            <div className="min-w-0 flex-1">{title}</div>
            {right}
          </div>
        )}
        <div className="relative min-h-0 flex-1">{children}</div>
      </div>
    </div>
  )
}

export function Phone() {
  const s = useSnap()
  const route = useRoute()
  const [tab, setTab] = useState<'chats' | 'inbox'>(route.query.get('tab') === 'inbox' ? 'inbox' : 'chats')
  const me = s.me.id
  const friends = friendsOf(s)
  const convs = useMemo(
    () =>
      [...s.conversations]
        .map((c) => ({ c, last: c.messages[c.messages.length - 1], other: c.memberIds.find((x) => x !== me)! }))
        .sort((a, b) => (b.last?.createdAt ?? '').localeCompare(a.last?.createdAt ?? '')),
    [s.conversations, me],
  )
  const withoutChat = friends.filter((f) => !s.conversations.some((c) => c.memberIds.includes(f.profile.id)))
  const { act } = useGame()

  useEffect(() => {
    if (tab !== 'inbox') return
    const unread = s.notifications.filter((n) => !n.readAt).map((n) => n.id)
    if (unread.length) {
      const t = window.setTimeout(() => void act((b) => b.markNotificationsRead(unread), { silent: true }), 1200)
      return () => window.clearTimeout(t)
    }
  }, [tab, s.notifications, act])

  return (
    <PhoneFrame title={<h1 className="display text-4xl">Phone</h1>}>
      <div className="absolute inset-0 overflow-y-auto px-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+24px)] md:pb-6">
        <Segmented
          ariaLabel="Phone"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'chats', label: 'Chats' },
            { value: 'inbox', label: `Inbox${s.notifications.some((n) => !n.readAt) ? ' •' : ''}` },
          ]}
        />
        {tab === 'chats' ? (
          <div className="mt-4 space-y-1">
            {convs.length === 0 && withoutChat.length === 0 && (
              <Empty
                icon="phone"
                title="Kein Netz"
                text="Noch keine Kontakte. Lade jemanden in deine Crew ein, um zu chatten und Missionen zu verschicken."
                action={
                  <button className="btn btn-primary" onClick={() => navigate('crew')}>
                    Zur Crew
                  </button>
                }
              />
            )}
            {convs.map(({ c, last, other }) => {
              const p = s.profiles[other]
              const unread = c.messages.filter((m) => m.senderId && m.senderId !== me && (!c.lastReadAt || m.createdAt > c.lastReadAt)).length
              return (
                <button key={c.id} onClick={() => navigate(`chat/${c.id}`)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition hover:bg-white/[.04]">
                  {p ? <Avatar profile={p} size={52} /> : <div className="h-[52px] w-[52px] rounded-full bg-asphalt" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{p?.playerName ?? 'Ehemaliger Kontakt'}</span>
                      {last && <span className={`shrink-0 text-xs ${unread ? 'text-pink' : 'text-mute'}`}>{timeAgo(last.createdAt)}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-sm ${unread ? 'text-ink' : 'text-mute'}`}>{last ? preview(last, me) : 'Sag Hallo 👋'}</span>
                      {unread > 0 && <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-pink px-1.5 text-[11px] font-bold text-midnight">{unread}</span>}
                    </div>
                  </div>
                </button>
              )
            })}
            {withoutChat.length > 0 && (
              <div className="pt-4">
                <div className="label mb-2 px-2">Kontakte</div>
                {withoutChat.map((f) => (
                  <button
                    key={f.profile.id}
                    className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/[.04]"
                    onClick={async () => {
                      const id = await act((b) => b.openConversation(f.profile.id))
                      if (id) navigate(`chat/${id}`)
                    }}
                  >
                    <Avatar profile={f.profile} size={44} />
                    <span className="flex-1 font-semibold">{f.profile.playerName}</span>
                    <Icon name="send" size={18} className="text-mute" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {s.notifications.length === 0 && <Empty icon="bell" title="Alles ruhig" text="Hier landen Missions-Updates, Level-Ups und Crew-Anfragen." />}
            {s.notifications.map((n) => (
              <button
                key={n.id}
                className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left ${n.readAt ? 'bg-white/[.03]' : 'bg-pink/10'}`}
                onClick={() => {
                  const mid = n.payload.mission_id ?? n.payload.missionId
                  if (mid) navigate(`mission/${mid}`)
                  else if (n.type.startsWith('connection') || n.type === 'duo_level') navigate('crew')
                }}
              >
                <span
                  className="mt-0.5 grid h-9 w-9 shrink-0 rotate-45 place-items-center rounded-xl"
                  style={{ background: `${NOTE_COLOR[n.type] ?? '#a7a1b5'}${n.readAt ? '14' : '26'}`, boxShadow: n.readAt ? undefined : `0 0 14px -4px ${NOTE_COLOR[n.type] ?? '#a7a1b5'}` }}
                >
                  <Icon name={NOTE_ICON[n.type] ?? 'bell'} size={17} className="-rotate-45" style={{ color: NOTE_COLOR[n.type] ?? '#F498C3', opacity: n.readAt ? 0.7 : 1 }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="display block text-lg leading-tight">{n.title}</span>
                  <span className="block text-sm text-mute">{n.body}</span>
                </span>
                <span className="shrink-0 text-xs text-mute">{timeAgo(n.createdAt)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </PhoneFrame>
  )
}

const NOTE_COLOR: Record<string, string> = {
  mission_new: '#F498C3',
  mission_update: '#FFAD76',
  mission_complete: '#80D5AF',
  level_up: '#F2CE83',
  connection_request: '#A18AFF',
  connection_accepted: '#A18AFF',
  duo_level: '#F498C3',
  achievement: '#F2CE83',
}

const NOTE_ICON: Record<string, string> = {
  achievement: 'star',
  mission_new: 'quests',
  mission_update: 'flag',
  mission_complete: 'trophy',
  level_up: 'xp',
  connection_request: 'crew',
  connection_accepted: 'crew',
  duo_level: 'bond',
}

function preview(m: Message, me: string) {
  const mine = m.senderId === me ? 'Du: ' : ''
  switch (m.kind) {
    case 'mission':
      return `${mine}◆ Mission: ${m.body}`
    case 'image':
      return `${mine}📷 Foto`
    case 'location':
      return `${mine}📍 Standort`
    case 'system':
      return m.body
    default:
      return mine + m.body
  }
}

// ------------------------------------------------------------------ chat
const EMOJI = ['😂', '😍', '🥹', '😎', '🔥', '💖', '🌴', '🌅', '🎮', '🏆', '💪', '🍕', '☕', '🌮', '🎉', '👀', '🙏', '✨', '😴', '🚗']

export function Chat({ id }: { id: string }) {
  const s = useSnap()
  const { act, setOpenConversationId, toast } = useGame()
  const c = s.conversations.find((x) => x.id === id)
  const [text, setText] = useState('')
  const [emoji, setEmoji] = useState(false)
  const [menu, setMenu] = useState(false)
  const [msgAction, setMsgAction] = useState<Message | null>(null)
  const [locConfirm, setLocConfirm] = useState(false)
  const [sending, setSending] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const me = s.me.id
  const other = c?.memberIds.find((x) => x !== me)
  const p = other ? s.profiles[other] : undefined
  const connected = !!other && s.connections.some((x) => x.otherId === other && x.status === 'accepted')

  useEffect(() => {
    setOpenConversationId(id)
    return () => setOpenConversationId(null)
  }, [id, setOpenConversationId])
  const lastId = c?.messages[c.messages.length - 1]?.id
  useEffect(() => {
    if (c) void act((b) => b.markConversationRead(c.id), { silent: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId])
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [lastId])

  if (!c) {
    return (
      <ChatShell>
        <Empty icon="phone" title="Chat nicht gefunden" text="Dieser Chat existiert nicht mehr." action={<button className="btn btn-ghost" onClick={() => back('phone')}>Zurück</button>} />
      </ChatShell>
    )
  }

  const send = async (msg: OutgoingMessage) => {
    setSending(true)
    const r = await act((b) => b.sendMessage(c.id, msg))
    setSending(false)
    if (r !== undefined) sfx.tap()
    return r !== undefined
  }

  return (
    <ChatShell
      left={
        <button className="grid h-10 w-10 place-items-center rounded-full bg-white/5" onClick={() => back('phone')} aria-label="Zurück">
          <Icon name="back" />
        </button>
      }
      title={
        <div className="flex items-center gap-3">
          {p && <Avatar profile={p} size={40} />}
          <div className="min-w-0">
            <div className="truncate font-semibold">{p?.playerName ?? 'Ehemaliger Kontakt'}</div>
            <div className="text-xs text-mute">{connected ? (p?.isDemoBot ? 'Demo-Partnerin' : 'verbunden') : 'nicht mehr verbunden'}</div>
          </div>
        </div>
      }
      right={
        connected && (
          <button className="btn btn-primary !px-3 !py-2 !text-xs" onClick={() => navigate(`new?to=${other}&from=${c.id}`)} aria-label="Mission senden">
            <Icon name="quests" size={16} /> Mission
          </button>
        )
      }
    >
      <div className="flex h-full flex-col">
        <div ref={scroller} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
          {c.messages.length === 0 && <p className="py-10 text-center text-sm text-mute">Noch keine Nachrichten. Schreib die erste – oder schick direkt eine Mission.</p>}
          {c.messages.map((m, i) => {
            const prev = c.messages[i - 1]
            const showTime = !prev || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 20 * 60e3
            return (
              <div key={m.id}>
                {showTime && <div className="label py-2 text-center !text-[0.62rem]">{new Date(m.createdAt).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</div>}
                <Bubble m={m} mine={m.senderId === me} onAction={() => m.kind === 'text' && setMsgAction(m)} />
              </div>
            )
          })}
        </div>

        {connected ? (
          <div className="border-t border-white/5 bg-[#16141f]/95 px-3 pt-2 pb-[calc(var(--safe-bottom)+10px)]">
            {emoji && (
              <div className="mb-2 grid grid-cols-10 gap-1">
                {EMOJI.map((e) => (
                  <button key={e} className="rounded-lg py-1 text-xl hover:bg-white/5" onClick={() => setText((t) => t + e)} aria-label={`Emoji ${e}`}>
                    {e}
                  </button>
                ))}
              </div>
            )}
            {menu && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mb-2 grid grid-cols-3 gap-2">
                <AttachBtn icon="quests" label="Mission" onClick={() => navigate(`new?to=${other}&from=${c.id}${text ? `&text=${encodeURIComponent(text)}` : ''}`)} />
                <AttachBtn icon="image" label="Foto" onClick={() => fileRef.current?.click()} />
                <AttachBtn icon="pin" label="Standort" onClick={() => setLocConfirm(true)} />
              </motion.div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) {
                  setMenu(false)
                  await send({ kind: 'image', image: f })
                }
              }}
            />
            <form
              className="flex items-end gap-2"
              onSubmit={async (e) => {
                e.preventDefault()
                if (!text.trim()) return
                const t = text
                setText('')
                setEmoji(false)
                if (!(await send({ kind: 'text', body: t }))) setText(t)
              }}
            >
              <button type="button" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition ${menu ? 'rotate-45 bg-pink text-midnight' : 'bg-white/5'}`} onClick={() => setMenu(!menu)} aria-label="Anhänge">
                <Icon name="plus" />
              </button>
              <div className="flex min-h-11 min-w-0 flex-1 items-end rounded-[22px] bg-white/[.06] pr-1">
                <textarea
                  rows={1}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                      e.preventDefault()
                      e.currentTarget.form?.requestSubmit()
                    }
                  }}
                  placeholder="Nachricht"
                  maxLength={4000}
                  className="max-h-32 min-h-11 w-0 min-w-0 flex-1 resize-none bg-transparent px-4 py-2.5 focus:outline-none"
                  aria-label="Nachricht"
                />
                <button type="button" className="grid h-9 w-9 place-items-center text-mute" onClick={() => setEmoji(!emoji)} aria-label="Emojis">
                  <Icon name="smile" size={20} />
                </button>
              </div>
              <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-pink to-sunset text-midnight disabled:opacity-40" disabled={!text.trim() || sending} aria-label="Senden">
                <Icon name="send" size={19} strokeWidth={2.2} />
              </button>
            </form>
          </div>
        ) : (
          <p className="px-4 pt-3 pb-[calc(var(--safe-bottom)+14px)] text-center text-sm text-mute">Ihr seid nicht mehr verbunden. Der Verlauf bleibt lesbar.</p>
        )}
      </div>

      <Sheet open={!!msgAction} onClose={() => setMsgAction(null)}>
        {msgAction && (
          <div className="space-y-2">
            <p className="rounded-2xl bg-white/5 p-3 text-sm">„{msgAction.body}“</p>
            {connected && (
              <button
                className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-pink/25 to-sunset/15 px-4 py-3.5 font-semibold"
                onClick={() => {
                  const target = msgAction.senderId === me ? other : me
                  navigate(`new?to=${target}&from=${c.id}&text=${encodeURIComponent(msgAction.body.slice(0, 120))}`)
                }}
              >
                <Icon name="quests" className="text-pink" /> Als Mission senden
              </button>
            )}
            <button
              className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3.5 font-semibold"
              onClick={() => {
                void navigator.clipboard?.writeText(msgAction.body)
                setMsgAction(null)
                toast({ title: 'Kopiert', tone: 'success' })
              }}
            >
              <Icon name="copy" /> Kopieren
            </button>
          </div>
        )}
      </Sheet>

      <Sheet open={locConfirm} onClose={() => setLocConfirm(false)} title="Standort teilen">
        <p className="text-sm text-mute">Dein aktueller Standort wird einmalig als Nachricht an {p?.playerName} gesendet. Keine Live-Verfolgung.</p>
        <button
          className="btn btn-primary mt-5 w-full"
          onClick={async () => {
            setLocConfirm(false)
            setMenu(false)
            try {
              const pos = await currentPosition()
              await send({ kind: 'location', lat: pos.lat, lng: pos.lng })
            } catch (e) {
              toast({ title: e instanceof Error ? e.message : 'Standort nicht verfügbar', tone: 'error' })
            }
          }}
        >
          <Icon name="pin" size={18} /> Einmalig teilen
        </button>
      </Sheet>
    </ChatShell>
  )
}

function ChatShell({ children, title, left, right }: { children: ReactNode; title?: ReactNode; left?: ReactNode; right?: ReactNode }) {
  return (
    <motion.div className="fixed inset-0 z-30 bg-midnight" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
      <PhoneFrame title={title} left={left} right={right}>
        {children}
      </PhoneFrame>
    </motion.div>
  )
}

function AttachBtn({ icon, label, onClick }: { icon: string; label: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1 rounded-2xl bg-white/5 py-3 text-sm">
      <Icon name={icon} className="text-pink" />
      {label}
    </button>
  )
}

function Bubble({ m, mine, onAction }: { m: Message; mine: boolean; onAction(): void }) {
  const press = useRef<number | undefined>(undefined)
  if (m.kind === 'system') {
    return (
      <div className="flex justify-center py-1">
        <span className="max-w-[85%] rounded-full bg-white/[.05] px-3 py-1 text-center font-cond text-xs font-semibold tracking-wider text-mute uppercase">{m.body}</span>
      </div>
    )
  }
  if (m.kind === 'mission' && m.missionId) return <MissionBubble missionId={m.missionId} mine={mine} fallback={m.body} />
  const longPress = {
    onPointerDown: () => (press.current = window.setTimeout(onAction, 480)),
    onPointerUp: () => window.clearTimeout(press.current),
    onPointerLeave: () => window.clearTimeout(press.current),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      onAction()
    },
  }
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        {...longPress}
        className={`group relative max-w-[78%] select-text rounded-[20px] text-[0.95rem] leading-snug ${
          mine ? 'rounded-br-md bg-gradient-to-br from-pink to-[#f7a9b8] text-midnight' : 'rounded-bl-md bg-asphalt-2'
        } ${m.kind === 'image' ? 'overflow-hidden p-1' : 'px-3.5 py-2'}`}
      >
        {m.kind === 'image' && (m.imageUrl ? <img src={m.imageUrl} alt="Foto" className="max-h-80 rounded-[16px] object-cover" loading="lazy" /> : <span className="block p-3 text-sm">Foto nicht verfügbar</span>)}
        {m.kind === 'location' && m.lat != null && (
          <button className="flex items-center gap-2 py-1 text-left" onClick={() => navigate(`world?lat=${m.lat}&lng=${m.lng}&name=Geteilter%20Standort`)}>
            <Icon name="pin" />
            <span>
              <span className="block font-semibold">Standort</span>
              <span className="block text-xs opacity-70">Auf der Karte zeigen</span>
            </span>
          </button>
        )}
        {m.kind === 'text' && <span className="whitespace-pre-wrap break-words">{m.body}</span>}
        <span className={`ml-2 inline-block translate-y-0.5 text-[10px] ${mine ? 'text-midnight/60' : 'text-mute'} ${m.kind === 'image' ? 'absolute right-3 bottom-2 rounded bg-black/40 px-1 text-white' : ''}`}>{clock(m.createdAt)}</span>
        {m.kind === 'text' && (
          <button onClick={onAction} className={`absolute top-1/2 -translate-y-1/2 opacity-0 transition group-hover:opacity-100 ${mine ? '-left-8' : '-right-8'}`} aria-label="Nachrichtenoptionen">
            <Icon name="more" size={18} className="text-mute" />
          </button>
        )}
      </div>
    </div>
  )
}

function MissionBubble({ missionId, mine, fallback }: { missionId: string; mine: boolean; fallback: string }) {
  const s = useSnap()
  const { act } = useGame()
  const m = s.missions.find((x) => x.id === missionId)
  if (!m) {
    return (
      <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
        <span className="rounded-2xl bg-white/5 px-3 py-2 text-sm text-mute">◆ Mission: {fallback} (nicht mehr verfügbar)</span>
      </div>
    )
  }
  const a = myAssignment(m, s.me.id)
  const t = MISSION_TYPES[m.type]
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className="relative w-[82%] max-w-80 overflow-hidden rounded-[22px] border border-white/10 bg-gradient-to-br from-asphalt-2 to-asphalt" style={{ boxShadow: `0 0 30px -10px ${t.color}` }}>
        <div className="h-1" style={{ background: `linear-gradient(90deg, ${t.color}, transparent)` }} />
        <button className="block w-full p-3.5 text-left" onClick={() => navigate(`mission/${m.id}`)}>
          <div className="flex items-center gap-3">
            <MissionGlyph type={m.type} size={32} />
            <div className="min-w-0">
              <div className="label !text-[0.6rem]" style={{ color: t.color }}>
                {mine ? 'Mission gesendet' : 'Neue Mission'}
              </div>
              <div className="display truncate text-xl">{m.title}</div>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between">
            <DifficultyPips d={m.difficulty} />
            <Rewards xp={m.rewardXp} credits={m.rewardCredits} bond={m.rewardBond} compact />
          </div>
          {!a && m.assignments[0] && <div className="mt-2 text-xs text-mute">Status: {STATUS_LABEL[m.assignments[0].status]}</div>}
        </button>
        {a?.status === 'available' ? (
          <div className="grid grid-cols-2 gap-px border-t border-white/5 bg-white/5">
            <button className="bg-asphalt py-2.5 font-cond text-sm font-bold tracking-wider text-mute uppercase" onClick={() => navigate(`mission/${m.id}`)}>
              Details
            </button>
            <button
              className="bg-asphalt py-2.5 font-cond text-sm font-bold tracking-wider text-pink uppercase"
              onClick={() =>
                act((b) => b.respondMission(a.id, 'accept')).then((r) => {
                  if (r !== undefined) sfx.mission()
                })
              }
            >
              Annehmen
            </button>
          </div>
        ) : (
          a && <div className="border-t border-white/5 px-3.5 py-2 text-xs text-mute">{STATUS_LABEL[a.status]}</div>
        )}
      </div>
    </div>
  )
}

export type { Conversation }
