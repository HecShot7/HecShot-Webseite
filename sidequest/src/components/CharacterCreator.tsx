import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { AvatarArt } from './Avatar'
import { Icon } from './Icon'
import { canWear, FACE_SLOTS, isFree, itemsFor, lockReason, randomAvatar, RARITY, SLOT_LABEL, type AvatarConfig, type Item, type Slot, type UnlockProgress } from '../game/wardrobe'
import { sfx } from '../lib/sfx'

export { randomAvatar }

const GROUPS: { id: string; label: string; slots: Slot[] }[] = [
  { id: 'body', label: 'Körper', slots: ['skin', 'build', 'faceShape'] },
  { id: 'face', label: 'Gesicht', slots: ['eyes', 'eyeColor', 'brows', 'nose', 'lips'] },
  { id: 'hair', label: 'Haare', slots: ['hair', 'hairColor', 'beard'] },
  { id: 'style', label: 'Make-up & Ink', slots: ['makeup', 'marks', 'tattoo'] },
  { id: 'top', label: 'Outfit', slots: ['top'] },
  { id: 'extras', label: 'Accessoires', slots: ['head', 'face', 'ear', 'neck'] },
  { id: 'scene', label: 'Kulisse', slots: ['scene'] },
]

/**
 * Character creator. Shows every item of a slot: wearable ones can be picked,
 * the others carry their price or unlock condition and lead to the shop (onShop).
 * Without onShop (onboarding) only wearable items are listed.
 */
export function CharacterCreator({
  value,
  onChange,
  owned,
  progress,
  onShop,
  photoUrl,
  onPhoto,
  onRemovePhoto,
}: {
  value: AvatarConfig
  onChange(v: AvatarConfig): void
  owned: ReadonlySet<string>
  progress: UnlockProgress
  onShop?(item: Item): void
  photoUrl?: string | null
  onPhoto?(f: File): void
  onRemovePhoto?(): void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [group, setGroup] = useState(GROUPS[0].id)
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

  return (
    <div>
      <div className="relative mx-auto aspect-square w-52">
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-pink/40 to-violet/20 blur-2xl" />
        <motion.div
          key={photoUrl ? 'photo' : JSON.stringify(value)}
          initial={{ scale: 0.95, opacity: 0.7 }}
          animate={{ scale: 1, opacity: 1 }}
          className="relative h-full w-full overflow-hidden rounded-[36px] border-2 border-white/10"
        >
          {photoUrl ? <img src={photoUrl} alt="Profilbild" className="h-full w-full object-cover" /> : <AvatarArt config={value} className="h-full w-full" />}
        </motion.div>
        <button
          className="glass absolute -right-2 -bottom-2 grid h-12 w-12 place-items-center rounded-2xl"
          onClick={() => {
            sfx.tap()
            onChange(randomAvatar())
          }}
          aria-label="Zufälliger Charakter"
        >
          <Icon name="dice" />
        </button>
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
            <button key={g.id} role="tab" aria-selected={group === g.id} className="chip shrink-0" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-5">
          {current.slots.map((slot) => {
            const all = itemsFor(slot)
            const list = onShop ? all : all.filter(wearable)
            const hidden = all.length - list.length
            return (
              <div key={slot}>
                <div className="label mb-2">{SLOT_LABEL[slot]}</div>
                <div className="flex flex-wrap gap-2">
                  {list.map((i) => (
                    <Option key={i.id} item={i} value={value} active={value[slot] === i.id} wearable={wearable(i)} owned={owned.has(i.id)} progress={progress} onPick={() => pick(i)} />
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
        </div>
      </div>
    </div>
  )
}

function Option({ item, value, active, wearable, owned, progress, onPick }: { item: Item; value: AvatarConfig; active: boolean; wearable: boolean; owned: boolean; progress: UnlockProgress; onPick(): void }) {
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
  return (
    <button onClick={onPick} aria-label={label} aria-pressed={active} className="flex w-[76px] flex-col items-center gap-1 text-center">
      <span className={`relative block h-[68px] w-[68px] overflow-hidden rounded-2xl bg-asphalt transition ${ring}`} style={rarity ? { boxShadow: `inset 0 0 0 1.5px ${rarity}` } : undefined}>
        <AvatarArt config={thumb} view={FACE_SLOTS.includes(item.slot) ? 'face' : 'full'} className={`h-full w-full ${wearable ? '' : 'opacity-45 grayscale-[.4]'}`} />
        {badge && <span className="absolute inset-x-0 bottom-0 flex justify-center bg-midnight/80 py-0.5 text-[10px] font-semibold text-gold">{badge}</span>}
        {owned && !active && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-success" aria-hidden />}
      </span>
      <span className="w-full truncate text-[11px] leading-tight text-mute">{item.name}</span>
    </button>
  )
}
