import { motion } from 'motion/react'
import { useSnap } from '../lib/store'
import { streak } from '../game/streak'
import { Icon } from './Icon'

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** the day streak: how many days in a row something real got done, and the last seven days */
export function StreakCard() {
  const s = useSnap()
  const st = streak(s)
  const now = new Date()
  const label = (i: number) => WD[new Date(now.getTime() - (6 - i) * 86_400_000).getDay()]
  const hot = st.days > 0
  const msg = st.today
    ? 'Heute erledigt. Morgen geht’s weiter.'
    : hot
      ? 'Heute noch eine Mission oder Quest – sonst reißt die Serie.'
      : 'Schließ heute etwas ab und starte deine Serie.'
  return (
    <div className="panel relative overflow-hidden rounded-3xl p-4" aria-label={`Serie: ${st.days} Tage`}>
      {hot && <div className="pointer-events-none absolute -top-10 -left-8 h-32 w-32 rounded-full bg-sunset/25 blur-2xl" />}
      <div className="relative flex items-center gap-3">
        <motion.div
          className={`grid h-12 w-12 place-items-center rounded-2xl ${hot ? 'bg-gradient-to-b from-gold to-sunset text-midnight' : 'bg-white/5 text-mute'}`}
          animate={hot && !st.today ? { scale: [1, 1.08, 1] } : undefined}
          transition={{ duration: 1.6, repeat: Infinity }}
        >
          <Icon name="flame" size={24} />
        </motion.div>
        <div className="min-w-0 flex-1">
          <div className="label">Serie</div>
          <div className="display text-2xl leading-none">
            {st.days} {st.days === 1 ? 'Tag' : 'Tage'}
            {st.best > st.days && <span className="ml-2 font-cond text-xs font-bold tracking-wider text-mute uppercase">Rekord {st.best}</span>}
          </div>
        </div>
        <div className="flex gap-1">
          {st.week.map((on, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <span
                className={`h-6 w-4 rounded-md ${on ? 'bg-gradient-to-b from-gold to-sunset' : i === 6 ? 'border border-dashed border-pink/60' : 'bg-white/[.06]'}`}
              />
              <span className={`font-cond text-[0.6rem] font-bold uppercase ${i === 6 ? 'text-pink' : 'text-mute'}`}>{label(i)}</span>
            </div>
          ))}
        </div>
      </div>
      <p className={`relative mt-3 text-xs ${st.today ? 'text-success' : hot ? 'text-gold' : 'text-mute'}`}>{msg}</p>
    </div>
  )
}
