import { StreakCard } from '../components/StreakCard'
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { unlockProgressOf, useGame, useSnap } from '../lib/store'
import { navigate } from '../lib/router'
import { Avatar } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { Bar, Sheet } from '../components/ui'
import { CharacterCreator } from '../components/CharacterCreator'
import { Character3D } from '../components/Character3D'
import { INTERESTS, SKILLS, SKILL_LABEL } from '../game/config'
import { levelProgress, nextRank, rankForLevel, skillProgress, duoProgress } from '../game/rules'
import { num, timeAgo } from '../lib/format'
import type { AvatarConfig } from '../lib/types'
import type { Look } from '../game/look'
import { shopLink } from '../game/wardrobe'
import { ACHIEVEMENT, ACHIEVEMENTS, progressOf, TIER_COLOR } from '../game/achievements'
import { Badge } from './Achievements'

const SKILL_COLOR: Record<string, string> = {
  fitness: '#FFAD76',
  mental: '#8fd9e8',
  knowledge: '#A18AFF',
  creativity: '#F498C3',
  exploration: '#80D5AF',
  discipline: '#F2CE83',
  social: '#ff9b8a',
}

export function Player() {
  const s = useSnap()
  const { backend } = useGame()
  const cfg = backend?.config
  const lp = levelProgress(s.me.xpTotal, cfg)
  const rank = rankForLevel(lp.level, cfg)
  const next = nextRank(lp.level, cfg)
  const [edit, setEdit] = useState(false)
  const [ledger, setLedger] = useState<'all' | 'xp' | 'credits' | 'bond'>('all')
  const questDone = s.quests.reduce((n, q) => n + q.completions.length, 0)
  const crew = s.connections.filter((c) => c.status === 'accepted')
  const bestDuo = crew.reduce((max, c) => Math.max(max, duoProgress(c.bondPoints, cfg).level), 0)
  const sent = s.missions.filter((m) => m.creatorId === s.me.id && m.assignments.some((a) => a.assigneeId !== s.me.id)).length
  const ranks = cfg?.ranks ?? []

  return (
    <div className="screen haze">
      {/* character hero */}
      <div className="relative px-5">
        <div className="absolute inset-x-0 -top-10 h-80 bg-[radial-gradient(60%_60%_at_50%_40%,rgb(244_152_195/.28),transparent_70%)]" />
        <div className="relative flex items-start justify-between">
          <div className="label !text-pink">Player</div>
          <button className="grid h-10 w-10 place-items-center rounded-full bg-white/5" onClick={() => navigate('settings')} aria-label="Einstellungen">
            <Icon name="settings" size={20} />
          </button>
        </div>
        <div className="relative mt-2 flex flex-col items-center text-center">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="relative">
            <div className="absolute inset-0 -m-3 rounded-[44px] bg-gradient-to-b from-pink/50 via-sunset/20 to-transparent blur-xl" />
            {s.me.avatarUrl ? (
              <div className="relative h-44 w-44 overflow-hidden rounded-[40px] border-2 border-white/10">
                <Avatar profile={s.me} size={176} className="!rounded-none" />
              </div>
            ) : (
              <Character3D avatar={s.me.avatar} look={s.me.look} focus="body" className="relative h-72 w-56 rounded-[40px] border-2 border-white/10" />
            )}
            <div className="display absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-gold px-3 py-1 text-xl text-midnight shadow-[0_0_20px_rgb(242_206_131/.6)]">LVL {lp.level}</div>
          </motion.div>
          <h1 className="display mt-7 text-5xl">{s.me.playerName}</h1>
          <div className="label mt-1 !text-gold">{rank}</div>
          {s.me.title && ACHIEVEMENT[s.me.title] && (
            <button className="mt-2 flex items-center gap-1.5 font-cond text-sm font-bold tracking-wide uppercase" style={{ color: TIER_COLOR[ACHIEVEMENT[s.me.title].tier] }} onClick={() => navigate('erfolge')}>
              <Icon name="star" size={13} /> {ACHIEVEMENT[s.me.title].title}
            </button>
          )}
          <div className="mt-4 flex gap-2">
            <button className="chip" onClick={() => setEdit(true)}>
              <Icon name="edit" size={13} /> Charakter
            </button>
            <button className="chip !border-gold/40 !text-gold" onClick={() => navigate('shop')}>
              <Icon name="bag" size={13} /> Shopping · {num(s.me.credits)} Credits
            </button>
          </div>
        </div>
        <div className="relative mt-6">
          <div className="flex justify-between font-cond text-sm font-semibold">
            <span className="text-gold">
              {num(lp.into)} / {num(lp.need)} XP
            </span>
            <span className="text-mute">{next ? `${next.name} ab Level ${next.minLevel}` : 'Höchster Rang'}</span>
          </div>
          <Bar value={lp.into / lp.need} className="mt-2" height={10} />
        </div>
      </div>

      <div className="mt-7 space-y-7 px-4">
        <StreakCard />
        <div className="grid grid-cols-3 gap-2">
          <Stat icon="xp" color="text-gold" n={num(s.me.xpTotal)} l="Gesamt-XP" />
          <Stat icon="coin" color="text-sunset" n={num(s.me.credits)} l="Credits" />
          <Stat icon="trophy" color="text-success" n={num(s.me.missionsCompleted)} l="Missionen" />
          <Stat icon="sun" color="text-gold" n={num(questDone)} l="Daily Quests" />
          <Stat icon="crew" color="text-violet" n={num(crew.length)} l="Crew" />
          <Stat icon="send" color="text-pink" n={num(sent)} l="Vergeben" />
        </div>
        {bestDuo > 0 && <p className="-mt-4 px-1 text-xs text-mute">Höchstes Duo-Level: {bestDuo}</p>}

        <section>
          <h2 className="label mb-3 px-1">Fähigkeiten</h2>
          <div className="panel space-y-3.5 rounded-[24px] p-4">
            {SKILLS.map((k) => {
              const sp = skillProgress(s.skills[k] ?? 0, cfg)
              return (
                <div key={k}>
                  <div className="flex items-baseline justify-between">
                    <span className="font-semibold">{SKILL_LABEL[k]}</span>
                    <span className="font-cond text-sm font-bold" style={{ color: SKILL_COLOR[k] }}>
                      Lvl {sp.level}
                    </span>
                  </div>
                  <Bar value={sp.into / sp.need} color={SKILL_COLOR[k]} className="mt-1.5" />
                </div>
              )
            })}
            <p className="pt-1 text-xs text-mute">Spielerische Fortschrittsanzeige aus abgeschlossenen Aktivitäten – keine Bewertung deiner Person oder Gesundheit.</p>
          </div>
        </section>

        <AchievementsTeaser />

        <section>
          <h2 className="label mb-3 px-1">Ränge</h2>
          <div className="flex flex-wrap gap-2">
            {ranks.map((r) => {
              const unlocked = lp.level >= r.minLevel
              return (
                <span key={r.name} className={`chip ${unlocked ? '!border-gold/50 !text-gold' : 'opacity-40'}`}>
                  <Icon name={unlocked ? 'star' : 'lock'} size={12} /> {r.name}
                  {!unlocked && <span className="text-mute">· Lvl {r.minLevel}</span>}
                </span>
              )
            })}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="label">Transaktionen</h2>
            <div className="flex gap-1">
              {(['all', 'xp', 'credits', 'bond'] as const).map((k) => (
                <button key={k} className="chip !px-2.5 !py-1 !text-[0.65rem]" aria-pressed={ledger === k} onClick={() => setLedger(k)}>
                  {k === 'all' ? 'Alle' : k === 'xp' ? 'XP' : k === 'credits' ? 'Credits' : 'Respekt'}
                </button>
              ))}
            </div>
          </div>
          <div className="panel divide-y divide-white/5 rounded-[24px] px-4">
            {s.transactions.filter((t) => ledger === 'all' || t.currency === ledger).length === 0 && <p className="py-6 text-center text-sm text-mute">Noch keine Buchungen.</p>}
            {s.transactions
              .filter((t) => ledger === 'all' || t.currency === ledger)
              .slice(0, 40)
              .map((t) => (
                <div key={t.id} className="flex items-center gap-3 py-3">
                  <Icon name={t.currency === 'xp' ? 'xp' : t.currency === 'credits' ? 'coin' : 'bond'} size={18} className={t.currency === 'xp' ? 'text-gold' : t.currency === 'credits' ? 'text-sunset' : 'text-pink'} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{t.reason}</div>
                    <div className="text-xs text-mute">{timeAgo(t.createdAt)}</div>
                  </div>
                  <span className="font-cond font-bold">+{t.amount}</span>
                </div>
              ))}
          </div>
          <p className="mt-2 px-1 text-xs text-mute">Credits sind eine virtuelle Spielwährung ohne realen Geldwert und können nicht ausgezahlt werden.</p>
        </section>
      </div>
      <ProfileEditor open={edit} onClose={() => setEdit(false)} />
    </div>
  )
}

function AchievementsTeaser() {
  const s = useSnap()
  const earned = new Set(s.achievements.map((a) => a.id))
  const latest = [...s.achievements].reverse().slice(0, 4).map((a) => ACHIEVEMENT[a.id]).filter(Boolean)
  // closest open goals first
  const next = ACHIEVEMENTS.filter((a) => !earned.has(a.id))
    .map((a) => ({ a, p: progressOf(a, s.achievementStats) }))
    .sort((x, y) => y.p.ratio - x.p.ratio)
    .slice(0, 3)
  return (
    <section>
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="label">Erfolge</h2>
        <button className="label !text-pink" onClick={() => navigate('erfolge')}>
          {earned.size}/{ACHIEVEMENTS.length} · Alle ansehen
        </button>
      </div>
      <button className="panel block w-full rounded-[24px] p-4 text-left" onClick={() => navigate('erfolge')} aria-label="Alle Erfolge ansehen">
        {latest.length > 0 && (
          <div className="mb-3 flex gap-1">
            {latest.map((a) => (
              <Badge key={a.id} a={a} done size={46} />
            ))}
          </div>
        )}
        <div className="space-y-2.5">
          {next.map(({ a, p }) => (
            <div key={a.id}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold">{a.name}</span>
                <span className="font-cond text-xs font-semibold text-mute">
                  {p.have}/{p.goal} · <span className="text-sunset">+{a.credits}</span>
                </span>
              </div>
              <Bar value={p.ratio} color={TIER_COLOR[a.tier]} className="mt-1" />
            </div>
          ))}
        </div>
      </button>
    </section>
  )
}

function Stat({ icon, color, n, l }: { icon: string; color: string; n: string; l: string }) {
  return (
    <div className="panel rounded-[20px] px-3 py-3">
      <Icon name={icon} size={18} className={color} />
      <div className="display mt-1.5 text-2xl">{n}</div>
      <div className="label !text-[0.6rem]">{l}</div>
    </div>
  )
}

export function ProfileEditor({ open, onClose }: { open: boolean; onClose(): void }) {
  const s = useSnap()
  const { act, backend } = useGame()
  const [name, setName] = useState(s.me.playerName)
  const [avatar, setAvatar] = useState<AvatarConfig>(s.me.avatar)
  const [look, setLook] = useState<Look>(s.me.look)
  const [interests, setInterests] = useState<string[]>(s.me.interests)
  const [goals, setGoals] = useState(s.me.goalsNote)
  // fresh copy each time the sheet opens (e.g. after a trip to the shop)
  useEffect(() => {
    if (!open) return
    setName(s.me.playerName)
    setAvatar(s.me.avatar)
    setLook(s.me.look)
    setInterests(s.me.interests)
    setGoals(s.me.goalsNote)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const owned = useMemo(() => new Set(s.ownedItems), [s.ownedItems])
  return (
    <Sheet open={open} onClose={onClose} title="Charakter" tall>
      <CharacterCreator
        value={avatar}
        onChange={setAvatar}
        look={look}
        onLookChange={setLook}
        owned={owned}
        progress={unlockProgressOf(s, backend?.config)}
        onShop={(item) => {
          onClose()
          navigate(shopLink(item))
        }}
        photoUrl={s.me.avatarUrl}
        onPhoto={(f) => act((b) => b.uploadAvatar(f), { success: 'Profilbild aktualisiert' })}
        onRemovePhoto={() => act((b) => b.removeAvatar())}
      />
      <div className="mt-6 space-y-5">
        <label className="block">
          <span className="label">Spielername</span>
          <input className="field mt-1 !text-lg" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} minLength={2} />
        </label>
        <div>
          <div className="label mb-2">Interessen</div>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((i) => (
              <button key={i.key} className="chip" aria-pressed={interests.includes(i.key)} onClick={() => setInterests(interests.includes(i.key) ? interests.filter((x) => x !== i.key) : [...interests, i.key])}>
                {i.label}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Meine Ziele</span>
          <textarea className="field mt-1 min-h-20" value={goals} onChange={(e) => setGoals(e.target.value)} maxLength={500} />
        </label>
        <button
          className="btn btn-primary w-full"
          disabled={name.trim().length < 2}
          onClick={async () => {
            const ok = await act((b) => b.updateProfile({ playerName: name, avatar, look, interests, goalsNote: goals }), { success: 'Gespeichert' })
            if (ok !== undefined) onClose()
          }}
        >
          Speichern
        </button>
      </div>
    </Sheet>
  )
}
