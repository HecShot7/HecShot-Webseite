import { useSnap } from '../lib/store'
import { navigate } from '../lib/router'
import { sfx } from '../lib/sfx'
import { AvatarArt } from './Avatar'
import { DEFAULT_AVATAR, type AvatarConfig } from '../game/wardrobe'
import { actReady, currentAct, goalDone } from '../game/story'

/** Juno's look (fictional contact) */
export const JUNO: AvatarConfig = {
  ...DEFAULT_AVATAR,
  skin: 'skin-4',
  faceShape: 'shape-heart',
  eyes: 'eyes-smirk',
  eyeColor: 'eye-hazel',
  brows: 'brow-arched',
  lips: 'lips-full',
  makeup: 'mk-wing',
  hair: 'hair-bob',
  hairColor: 'hc-violet',
  top: 'top-leather',
  ear: 'ear-hoops',
  face: 'face-aviator',
  scene: 'scene-skyline',
}

export function JunoFace({ size = 40 }: { size?: number }) {
  return (
    <span className="block shrink-0 overflow-hidden rounded-full ring-2 ring-violet" style={{ width: size, height: size }}>
      <AvatarArt config={JUNO} view="face" className="h-full w-full" />
    </span>
  )
}

/** compact story card for the map HUD */
export function StoryPill() {
  const s = useSnap()
  const cur = currentAct(s.story)
  if (!cur) return null
  const ready = actReady(cur, s.achievementStats)
  const done = cur.goals.filter((g) => goalDone(g, s.achievementStats)).length
  return (
    <button
      onClick={() => {
        sfx.open()
        navigate('story')
      }}
      className={`pointer-events-auto mt-3 flex max-w-[85%] items-center gap-2.5 rounded-2xl bg-midnight/75 py-1.5 pr-3 pl-1.5 text-left backdrop-blur ${ready ? 'ring-2 ring-gold' : 'ring-1 ring-white/10'}`}
      aria-label={`Story: Akt ${cur.n}, ${cur.title}, ${done} von ${cur.goals.length} Zielen`}
    >
      <JunoFace size={34} />
      <span className="min-w-0">
        <span className="label block !text-[0.6rem] !text-pink">
          Akt {cur.n} · {done}/{cur.goals.length}
        </span>
        <span className="block truncate text-sm font-semibold">{ready ? 'Akt abschließen!' : cur.title}</span>
      </span>
      {ready && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-gold" />}
    </button>
  )
}
