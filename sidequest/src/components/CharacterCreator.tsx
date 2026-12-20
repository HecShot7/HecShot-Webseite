import { useRef, useState } from 'react'
import { AvatarArt } from './Avatar'
import { Character3D } from './Character3D'
import { Icon } from './Icon'
import { FATHERS, heritageSkin, MOTHERS, PARENTS, randomLook, SLIDERS, type Look } from '../game/look'
import { canWear, FACE_SLOTS, isFree, ITEM, itemsFor, lockReason, randomAvatar, RARITY, SLOT_LABEL, type AvatarConfig, type Item, type Slot, type UnlockProgress } from '../game/wardrobe'
import type { Focus } from '../three/Stage'
import type { ThumbView } from '../three/thumbs'
import { Thumb3D } from './Thumb3D'
import { sfx } from '../lib/sfx'

export { randomAvatar }

type Panel = 'heritage' | 'shape' | 'slots'
const GROUPS: { id: string; label: string; focus: Focus; panel: Panel; slots: Slot[]; sliders?: 'face' | 'body' }[] = [
  { id: 'heritage', label: 'Herkunft', focus: 'face', panel: 'heritage', slots: ['skin'] },
  { id: 'face', label: 'Gesicht', focus: 'face', panel: 'shape', slots: ['faceShape', 'nose', 'lips'], sliders: 'face' },
  { id: 'eyes', label: 'Augen', focus: 'face', panel: 'slots', slots: ['eyes', 'eyeColor', 'brows'] },
  { id: 'hair', label: 'Haare', focus: 'face', panel: 'slots', slots: ['hair', 'hairColor', 'beard'] },
  { id: 'style', label: 'Make-up & Ink', focus: 'face', panel: 'slots', slots: ['makeup', 'marks', 'tattoo'] },
  { id: 'body', label: 'Körper', focus: 'body', panel: 'shape', slots: ['build'], sliders: 'body' },
  { id: 'top', label: 'Outfit', focus: 'torso', panel: 'slots', slots: ['top'] },
  { id: 'extras', label: 'Accessoires', focus: 'face', panel: 'slots', slots: ['head', 'face', 'ear', 'neck'] },
  { id: 'scene', label: 'Kulisse', focus: 'body', panel: 'slots', slots: ['scene'] },
]

/**
 * 3D character creator. Heritage blend, face and body sliders (always free) and
 * every wardrobe item: wearable ones can be picked, the others carry their price
 * or unlock condition and lead to the shop (onShop). Without onShop (onboarding)
 * only wearable items are listed.
 */
export function CharacterCreator({
  value,
  onChange,
  look,
  onLookChange,
  owned,
  progress,
  onShop,
  photoUrl,
  onPhoto,
  onRemovePhoto,
}: {
  value: AvatarConfig
  onChange(v: AvatarConfig): void
  look: Look
  onLookChange(l: Look): void
  owned: ReadonlySet<string>
  progress: UnlockProgress
  onShop?(item: Item): void
  photoUrl?: string | null
  onPhoto?(f: File): void
  onRemovePhoto?(): void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [group, setGroup] = useState(GROUPS[0].id)
  const [view, setView] = useState<Focus | null>(null)
  const wearable = (i: Item) => canWear(i, owned, progress)
  const pick = (i: Item) => {
    if (!wearable(i)) {
      sfx.tap()
      onShop?.(i)
      return
    }
    sfx.tap()
    onChange({ ...value, [i.slot]: i.id })
  }
  const current = GROUPS.find((g) => g.id === group)!
  const focus = view ?? current.focus
  const setParent = (patch: Partial<Look>) => {
    const next = { ...look, ...patch }
    onLookChange(next)
    // keep the skin in step with the parents unless the player picked a different one by hand
    if (value.skin === heritageSkin(look)) onChange({ ...value, skin: heritageSkin(next) })
  }

  return (
    <div>
      <div className="relative -mx-5 sm:mx-0">
        {photoUrl ? (
          <div className="mx-auto aspect-square w-52 overflow-hidden rounded-[36px] border-2 border-white/10">
            <img src={photoUrl} alt="Profilbild" className="h-full w-full object-cover" />
          </div>
        ) : (
          <Character3D avatar={value} look={look} focus={focus} className="h-[46vh] max-h-[440px] min-h-[300px] w-full sm:rounded-[28px]" />
        )}
        {!photoUrl && (
          <>
            <div className="absolute top-3 left-3 flex gap-1.5" role="group" aria-label="Ansicht">
              {(
                [
                  ['face', 'Gesicht'],
                  ['torso', 'Oberkörper'],
                  ['body', 'Ganz'],
                ] as const
              ).map(([f, label]) => (
                <button key={f} className={`chip !py-1 text-xs backdrop-blur ${focus === f ? '' : '!bg-midnight/70'}`} aria-pressed={focus === f} onClick={() => setView(f)}>
                  {label}
                </button>
              ))}
            </div>
            <button
              className="glass absolute right-3 bottom-3 grid h-12 w-12 place-items-center rounded-2xl"
              onClick={() => {
                sfx.tap()
                const l = randomLook()
                onLookChange(l)
                onChange({ ...randomAvatar(), skin: heritageSkin(l) })
              }}
              aria-label="Zufälliger Charakter"
            >
              <Icon name="dice" />
            </button>
            <p className="pointer-events-none absolute bottom-4 left-4 text-[11px] font-semibold text-ink/70">Ziehen zum Drehen</p>
          </>
        )}
      </div>

      {onPhoto && (
        <div className="mt-4 flex justify-center gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onPhoto(e.target.files[0])} />
          <button className="chip" onClick={() => fileRef.current?.click()}>
            <Icon name="camera" size={14} /> Eigenes Foto
          </button>
          {photoUrl && onRemovePhoto && (
            <button className="chip" onClick={onRemovePhoto}>
              <Icon name="close" size={14} /> Foto entfernen
            </button>
          )}
        </div>
      )}

      <div className={photoUrl ? 'pointer-events-none opacity-40' : ''}>
        <div role="tablist" aria-label="Bereich" className="no-scrollbar -mx-1 mt-5 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              role="tab"
              aria-selected={group === g.id}
              className="chip shrink-0"
              aria-pressed={group === g.id}
              onClick={() => {
                setGroup(g.id)
                setView(null)
              }}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-5">
          {current.panel === 'heritage' && <Heritage look={look} onParent={setParent} />}
          {current.slots.map((slot) => {
            const all = itemsFor(slot)
            const list = onShop ? all : all.filter(wearable)
            const hidden = all.length - list.length
            return (
              <div key={slot}>
                <div className="label mb-2">{slot === 'skin' ? 'Hautton (feinjustieren)' : SLOT_LABEL[slot]}</div>
                <div className="flex flex-wrap gap-2">
                  {list.map((i) => (
                    <Option key={i.id} item={i} value={value} look={look} active={value[slot] === i.id} wearable={wearable(i)} owned={owned.has(i.id)} progress={progress} onPick={() => pick(i)} />
                  ))}
                </div>
                {hidden > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-mute">
                    <Icon name="lock" size={13} /> {hidden} weitere im Shop – mit Credits aus Missionen
                  </p>
                )}
              </div>
            )
          })}
          {current.sliders && <Sliders group={current.sliders} look={look} onChange={onLookChange} />}
        </div>
      </div>
    </div>
  )
}

function Heritage({ look, onParent }: { look: Look; onParent(p: Partial<Look>): void }) {
  const row = (label: string, ids: number[], key: 'mum' | 'dad') => (
    <div>
      <div className="label mb-2">{label}</div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ids.map((i) => {
          const p = PARENTS[i]
          const active = look[key] === i
          const skin = ITEM[`skin-${[1, 7, 2, 3, 4, 5, 8, 6][p.tone]}`]?.c ?? '#D49E79'
          return (
            <button
              key={i}
              aria-pressed={active}
              aria-label={`${label}: ${p.name}`}
              onClick={() => {
                sfx.tap()
                onParent({ [key]: i })
              }}
              className={`flex w-16 shrink-0 flex-col items-center gap-1 rounded-2xl p-1.5 transition ${active ? 'bg-pink/15 ring-2 ring-pink' : 'bg-asphalt'}`}
            >
              <span className="grid h-11 w-11 place-items-center rounded-full font-display text-lg text-midnight" style={{ background: skin }}>
                {p.name[0]}
              </span>
              <span className="text-[11px] text-mute">{p.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
  return (
    <div className="space-y-4">
      {row('Mutter', MOTHERS, 'mum')}
      {row('Vater', FATHERS, 'dad')}
      <Range label="Ähnlichkeit" min="Mutter" max="Vater" value={look.mix} lo={0} onChange={(mix) => onParent({ mix })} />
      <Range label="Körpertyp" min="Feminin" max="Maskulin" value={look.sex ?? 0.6} onChange={(sex) => onParent({ sex })} />
    </div>
  )
}

function Sliders({ group, look, onChange }: { group: 'face' | 'body'; look: Look; onChange(l: Look): void }) {
  const list = SLIDERS.filter((x) => x.group === group)
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="label">{group === 'face' ? 'Gesichtszüge' : 'Proportionen'}</div>
        <button
          className="text-xs font-semibold text-pink"
          onClick={() => onChange({ ...look, ...Object.fromEntries(list.map((x) => [x.key, 0])) })}
        >
          Zurücksetzen
        </button>
      </div>
      <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        {list.map((x) => (
          <Range key={x.key} label={x.label} min={x.min} max={x.max} value={look[x.key]} onChange={(n) => onChange({ ...look, [x.key]: n })} />
        ))}
      </div>
    </div>
  )
}

function Range({ label, min, max, value, lo = -1, onChange }: { label: string; min: string; max: string; value: number; lo?: number; onChange(n: number): void }) {
  return (
    <label className="block">
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{label}</span>
      </div>
      <input type="range" className="sq-range mt-1 w-full" min={lo} max={1} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
      <div className="flex justify-between text-[10px] tracking-wide text-mute uppercase">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </label>
  )
}

/** slots whose pieces the 3D character shows: their thumbnails are drawn from it */
const CREATOR3D: Partial<Record<Slot, ThumbView>> = { hair: 'hair', beard: 'face', head: 'hair', face: 'face', ear: 'ear', makeup: 'face', neck: 'chest', top: 'torso' }

function Option({ item, value, look, active, wearable, owned, progress, onPick }: { item: Item; value: AvatarConfig; look: Look; active: boolean; wearable: boolean; owned: boolean; progress: UnlockProgress; onPick(): void }) {
  const lock = lockReason(item, progress)
  const badge = wearable ? null : lock ? (
    <span className="flex items-center gap-0.5">
      <Icon name="lock" size={10} strokeWidth={2.4} /> {item.minLevel && progress.level < item.minLevel ? `Lv ${item.minLevel}` : 'Bonus'}
    </span>
  ) : (
    <span className="flex items-center gap-0.5">
      <Icon name="coin" size={10} strokeWidth={2.4} /> {item.price}
    </span>
  )
  const ring = active ? 'ring-2 ring-ink ring-offset-2 ring-offset-midnight' : ''
  const label = `${item.name}${wearable ? '' : lock ? ` – gesperrt: ${lock.text}` : ` – ${item.price} Credits`}`
  const rarity = !isFree(item) && RARITY[item.rarity].color

  if (item.slot === 'skin' || item.slot === 'hairColor' || item.slot === 'eyeColor') {
    return (
      <button onClick={onPick} aria-label={label} aria-pressed={active} title={item.name} className="relative flex flex-col items-center gap-1">
        <span
          className={`block h-10 w-10 rounded-full transition ${ring} ${wearable ? '' : 'opacity-45'}`}
          style={{ background: item.c2 ? `linear-gradient(135deg, ${item.c}, ${item.c2})` : item.c }}
        />
        {badge && <span className="text-[10px] font-semibold text-gold">{badge}</span>}
      </button>
    )
  }
  const thumb = { ...value, [item.slot]: item.id }
  // nothing hides what the tile shows: no hat over hair styles, no hat or long hair over earrings
  if (item.slot === 'hair' || item.slot === 'ear') thumb.head = 'head-none'
  if (item.slot === 'ear') thumb.hair = 'hair-buzz'
  return (
    <button onClick={onPick} aria-label={label} aria-pressed={active} className="flex w-[76px] flex-col items-center gap-1 text-center">
      <span className={`relative block h-[68px] w-[68px] overflow-hidden rounded-2xl bg-asphalt transition ${ring}`} style={rarity ? { boxShadow: `inset 0 0 0 1.5px ${rarity}` } : undefined}>
        {CREATOR3D[item.slot] ? (
          <Thumb3D avatar={thumb} look={look} view={CREATOR3D[item.slot]!} className={`h-full w-full ${wearable ? '' : 'opacity-45 grayscale-[.4]'}`} />
        ) : (
          <AvatarArt config={thumb} view={FACE_SLOTS.includes(item.slot) ? 'face' : 'full'} className={`h-full w-full ${wearable ? '' : 'opacity-45 grayscale-[.4]'}`} />
        )}
        {badge && <span className="absolute inset-x-0 bottom-0 flex justify-center bg-midnight/80 py-0.5 text-[10px] font-semibold text-gold">{badge}</span>}
        {owned && !active && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-success" aria-hidden />}
      </span>
      <span className="w-full truncate text-[11px] leading-tight text-mute">{item.name}</span>
    </button>
  )
}
