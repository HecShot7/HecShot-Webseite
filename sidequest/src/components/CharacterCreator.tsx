import { useRef } from 'react'
import { motion } from 'motion/react'
import { ACCESSORIES, AvatarArt, BGS, HAIR_COLORS, HAIR_NAMES, OUTFITS, SKIN } from './Avatar'
import { Icon } from './Icon'
import type { AvatarConfig } from '../lib/types'
import { sfx } from '../lib/sfx'

export const randomAvatar = (): AvatarConfig => ({
  skin: Math.floor(Math.random() * SKIN.length),
  hair: Math.floor(Math.random() * HAIR_NAMES.length),
  hairColor: Math.floor(Math.random() * HAIR_COLORS.length),
  outfit: Math.floor(Math.random() * OUTFITS.length),
  accessory: Math.floor(Math.random() * ACCESSORIES.length),
  bg: Math.floor(Math.random() * BGS.length),
})

export function CharacterCreator({
  value,
  onChange,
  photoUrl,
  onPhoto,
  onRemovePhoto,
}: {
  value: AvatarConfig
  onChange(v: AvatarConfig): void
  photoUrl?: string | null
  onPhoto?(f: File): void
  onRemovePhoto?(): void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const set = (k: keyof AvatarConfig, v: number) => {
    sfx.tap()
    onChange({ ...value, [k]: v })
  }
  return (
    <div>
      <div className="relative mx-auto aspect-square w-52">
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-pink/40 to-violet/20 blur-2xl" />
        <motion.div key={photoUrl ? 'photo' : JSON.stringify(value)} initial={{ scale: 0.94, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="relative h-full w-full overflow-hidden rounded-[36px] border-2 border-white/10">
          {photoUrl ? <img src={photoUrl} alt="Profilbild" className="h-full w-full object-cover" /> : <AvatarArt config={value} className="h-full w-full" />}
        </motion.div>
        <button className="glass absolute -right-2 -bottom-2 grid h-12 w-12 place-items-center rounded-2xl" onClick={() => onChange(randomAvatar())} aria-label="Zufälliger Charakter">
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

      <div className={`mt-5 space-y-4 ${photoUrl ? 'pointer-events-none opacity-40' : ''}`}>
        <Row label="Haut">
          {SKIN.map((c, i) => (
            <Swatch key={c} color={c} active={value.skin === i} onClick={() => set('skin', i)} label={`Hautton ${i + 1}`} />
          ))}
        </Row>
        <Row label="Frisur">
          {HAIR_NAMES.map((n, i) => (
            <button key={n} className="chip !text-[0.72rem]" aria-pressed={value.hair === i} onClick={() => set('hair', i)}>
              {n}
            </button>
          ))}
        </Row>
        <Row label="Haarfarbe">
          {HAIR_COLORS.map((c, i) => (
            <Swatch key={c} color={c} active={value.hairColor === i} onClick={() => set('hairColor', i)} label={`Haarfarbe ${i + 1}`} />
          ))}
        </Row>
        <Row label="Outfit">
          {OUTFITS.map((o, i) => (
            <button key={o.name} className="chip !text-[0.72rem]" aria-pressed={value.outfit === i} onClick={() => set('outfit', i)}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: o.color }} /> {o.name}
            </button>
          ))}
        </Row>
        <Row label="Extra">
          {ACCESSORIES.map((n, i) => (
            <button key={n} className="chip !text-[0.72rem]" aria-pressed={value.accessory === i} onClick={() => set('accessory', i)}>
              {n}
            </button>
          ))}
        </Row>
        <Row label="Hintergrund">
          {BGS.map(([a, b], i) => (
            <button
              key={i}
              onClick={() => set('bg', i)}
              aria-label={`Hintergrund ${i + 1}`}
              aria-pressed={value.bg === i}
              className={`h-9 w-9 shrink-0 rounded-xl transition ${value.bg === i ? 'ring-2 ring-ink ring-offset-2 ring-offset-midnight' : ''}`}
              style={{ background: `linear-gradient(180deg, ${a}, ${b})` }}
            />
          ))}
        </Row>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label mb-2">{label}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

function Swatch({ color, active, onClick, label }: { color: string; active: boolean; onClick(): void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`h-9 w-9 shrink-0 rounded-full transition ${active ? 'ring-2 ring-ink ring-offset-2 ring-offset-midnight' : ''}`}
      style={{ background: color }}
    />
  )
}
