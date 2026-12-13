// Loaded on demand from the map: the full mission catalog only downloads when a hotspot is opened.
import { activitiesForSpot, type Activity, type SpotCat } from '../game/activities'
import { DifficultyPips } from '../components/ui'
import { Icon } from '../components/Icon'

export { ActivitySheet } from './Board'

export function SpotActivityList({ cat, onPick }: { cat: SpotCat; onPick(a: Activity): void }) {
  return (
    <div className="space-y-2">
      {activitiesForSpot(cat).map((a) => (
        <button key={a.id} className="flex w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-left" onClick={() => onPick(a)}>
          <DifficultyPips d={a.difficulty} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{a.title}</span>
            <span className="block truncate text-xs text-mute">{a.desc}</span>
          </span>
          {a.who === 'duo' && <Icon name="heart" size={15} className="shrink-0 text-pink" />}
          <Icon name="chevron" size={16} className="shrink-0 text-mute" />
        </button>
      ))}
    </div>
  )
}
