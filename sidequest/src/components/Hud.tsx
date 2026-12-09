import { motion } from 'motion/react'
import { useGame, useSnap } from '../lib/store'
import { levelProgress, rankForLevel } from '../game/rules'
import { LevelAvatar } from './Avatar'
import { Icon } from './Icon'
import { num } from '../lib/format'
import { navigate } from '../lib/router'

export function Hud() {
  const s = useSnap()
  const { backend } = useGame()
  const lp = levelProgress(s.me.xpTotal, backend?.config)
  const unread = s.notifications.filter((n) => !n.readAt).length
  return (
    <div className="pointer-events-auto flex items-center gap-3">
      <button onClick={() => navigate('player')} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-label="Spielerprofil öffnen">
        <LevelAvatar profile={s.me} size={44} progress={lp.into / lp.need} level={lp.level} />
        <div className="min-w-0 flex-1">
          <div className="display truncate text-xl leading-none drop-shadow">{s.me.playerName}</div>
          <div className="label mt-1 !text-[0.66rem] !text-gold">{rankForLevel(lp.level, backend?.config)}</div>
          <div className="mt-1.5 h-1 max-w-40 overflow-hidden rounded-full bg-black/40">
            <motion.div
              className="h-full rounded-full bg-gold"
              initial={false}
              animate={{ width: `${(lp.into / lp.need) * 100}%` }}
              style={{ boxShadow: '0 0 8px var(--color-gold)' }}
            />
          </div>
        </div>
      </button>
      <button onClick={() => navigate('shop')} className="glass flex items-center gap-1.5 rounded-full px-3 py-2 font-cond text-base font-bold text-sunset" aria-label={`${s.me.credits} Credits – zum Shop`}>
        <Icon name="coin" size={16} strokeWidth={2.2} />
        {num(s.me.credits)}
      </button>
      <button onClick={() => navigate('phone?tab=inbox')} className="glass relative grid h-10 w-10 place-items-center rounded-full" aria-label={`Benachrichtigungen, ${unread} neu`}>
        <Icon name="bell" size={19} />
        {unread > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-pink px-1 text-[10px] font-bold text-midnight">{unread > 9 ? '9+' : unread}</span>}
      </button>
    </div>
  )
}
