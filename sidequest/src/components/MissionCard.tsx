import { motion } from 'motion/react'
import type { Mission } from '../lib/types'
import { myAssignment, useSnap } from '../lib/store'
import { DifficultyPips, MISSION_TYPES, MissionGlyph, Rewards, STATUS_LABEL } from './ui'
import { Icon } from './Icon'
import { Avatar } from './Avatar'
import { navigate } from '../lib/router'
import { until } from '../lib/format'

export function MissionCard({ mission, compact }: { mission: Mission; compact?: boolean }) {
  const s = useSnap()
  const a = myAssignment(mission, s.me.id)
  const t = MISSION_TYPES[mission.type]
  const creator = s.profiles[mission.creatorId]
  const fromOther = mission.creatorId !== s.me.id
  const status = a?.status ?? (mission.status === 'draft' ? 'draft' : mission.status === 'cancelled' ? 'cancelled' : undefined)
  const others = mission.assignments.filter((x) => x.assigneeId !== s.me.id)
  const done = a?.doneObjectives.length ?? 0
  return (
    <motion.button
      layout
      onClick={() => navigate(`mission/${mission.id}`)}
      className="group relative w-full overflow-hidden rounded-[22px] border border-white/[.07] bg-asphalt/80 text-left transition active:scale-[.985]"
      style={{ boxShadow: status === 'available' ? `0 0 0 1px ${t.color}55, 0 10px 30px -12px ${t.color}55` : undefined }}
    >
      <div className="absolute inset-y-0 left-0 w-1" style={{ background: t.color, boxShadow: `0 0 14px ${t.color}` }} />
      <div className={`flex items-center gap-4 ${compact ? 'p-3.5 pl-5' : 'p-4 pl-5'}`}>
        <MissionGlyph type={mission.type} size={compact ? 34 : 40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="label !text-[0.62rem]" style={{ color: t.color }}>
              {t.label}
            </span>
            {status && (
              <span className={`label !text-[0.62rem] ${status === 'available' ? '!text-pink' : status === 'awaiting_confirmation' ? '!text-gold' : ''}`}>
                · {status === 'available' && fromOther ? 'Neu' : STATUS_LABEL[status]}
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate text-[1.05rem] font-semibold">{mission.title}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
            <DifficultyPips d={mission.difficulty} />
            {!compact && <Rewards xp={mission.rewardXp} credits={mission.rewardCredits} bond={mission.rewardBond} compact />}
            {mission.objectives.length > 0 && a && (
              <span className="flex items-center gap-1">
                <Icon name="list" size={13} /> {done}/{mission.objectives.length}
              </span>
            )}
            {mission.deadline && !['completed', 'expired', 'declined', 'cancelled'].includes(status ?? '') && (
              <span className="flex items-center gap-1 text-sunset">
                <Icon name="clock" size={13} /> {until(mission.deadline)}
              </span>
            )}
            {mission.lat != null && <Icon name="pin" size={13} />}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {fromOther && creator ? (
            <Avatar profile={creator} size={30} />
          ) : others.length > 0 ? (
            <div className="flex -space-x-2">
              {others.slice(0, 3).map((o) => s.profiles[o.assigneeId] && <Avatar key={o.id} profile={s.profiles[o.assigneeId]} size={26} className="ring-2 ring-asphalt" />)}
            </div>
          ) : null}
          <Icon name="chevron" size={16} className="text-mute" />
        </div>
      </div>
    </motion.button>
  )
}
