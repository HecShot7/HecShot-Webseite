import { THUMB3D, Thumb3D } from '../components/Thumb3D'
import { Character3D } from '../components/Character3D'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { unlockProgressOf, useGame, useSnap } from '../lib/store'
import { back, navigate } from '../lib/router'
import { AvatarArt } from '../components/Avatar'
import { Icon } from '../components/Icon'
import { Bar, useConfirm } from '../components/ui'
import { DemoBackend } from '../lib/backend/demo'
import { canWear, FACE_SLOTS, isFree, ITEM, ITEMS, itemsFor, lockReason, RARITY, shopLink, SLOT_LABEL, STORES, type AvatarConfig, type Item, type Slot, type StoreId } from '../game/wardrobe'
import { num } from '../lib/format'
import { sfx } from '../lib/sfx'

/** the piece each storefront shows on your character */
const SIGNATURE: Record<StoreId, string> = { barber: 'hair-pompadour', threads: 'top-racer', bling: 'face-aviator', ink: 'tat-dragon', studio: 'scene-palms' }

function useWardrobe() {
  const s = useSnap()
  const { backend } = useGame()
  const owned = useMemo(() => new Set(s.ownedItems), [s.ownedItems])
  const progress = unlockProgressOf(s, backend?.config)
  return { s, owned, progress }
}

function CreditsPill({ credits }: { credits: number }) {
  return (
    <motion.div key={credits} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 font-cond text-lg font-bold text-gold">
      <Icon name="coin" size={17} strokeWidth={2.2} /> {num(credits)}
    </motion.div>
  )
}

function DemoCredits() {
  const { backend, act } = useGame()
  if (!(backend instanceof DemoBackend)) return null
  return (
    <button
      className="chip !border-dashed !text-[0.7rem]"
      onClick={() => act((b) => (b as DemoBackend).grantDemoCredits(500), { success: 'Demo: +500 Credits' }).then(() => sfx.coin())}
    >
      <Icon name="plus" size={12} /> 500 Credits · nur Demo
    </button>
  )
}

export function Shop({ store, item }: { store?: string; item?: string | null }) {
  const valid = STORES.find((x) => x.id === store)
  return valid ? <Store key={valid.id + (item ?? '')} id={valid.id} initialItem={item ?? null} /> : <ShopHome />
}

// ------------------------------------------------------------------ overview

function ShopHome() {
  const { s, owned, progress } = useWardrobe()
  const upcoming = ITEMS.filter((i) => i.minLevel && i.minLevel > progress.level && i.price > 0)
    .sort((a, b) => a.minLevel! - b.minLevel! || a.price - b.price)
    .slice(0, 5)
  const rewards = ITEMS.filter((i) => i.price === 0 && !isFree(i))
  return (
    <div className="mx-auto min-h-dvh max-w-xl px-5 pt-[calc(var(--safe-top)+14px)] pb-16">
      <div className="flex items-center justify-between gap-3">
        <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('player')} aria-label="Zurück">
          <Icon name="back" />
        </button>
        <CreditsPill credits={s.me.credits} />
      </div>
      <div className="label mt-5 !text-pink">Shopping</div>
      <h1 className="display mt-1 text-[2.9rem] leading-[0.92]">Dein Style. Deine Credits.</h1>
      <p className="mt-3 text-mute">Credits verdienst du mit Missionen und Daily Quests. Seltene Teile schalten sich mit deinem Level, deinen Missionen und eurem Duo-Level frei.</p>
      <div className="mt-3">
        <DemoCredits />
      </div>

      <div className="mt-7 space-y-3">
        {STORES.map((st, n) => {
          const items = ITEMS.filter((i) => st.slots.includes(i.slot) && !isFree(i))
          const have = items.filter((i) => owned.has(i.id)).length
          const buyable = items.filter((i) => i.price > 0 && !owned.has(i.id) && !lockReason(i, progress) && i.price <= s.me.credits).length
          return (
            <motion.button
              key={st.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: n * 0.06 }}
              onClick={() => {
                sfx.open()
                navigate(`shop/${st.id}`)
              }}
              className="relative flex w-full items-center gap-4 overflow-hidden rounded-[26px] border bg-asphalt p-3 pr-4 text-left"
              style={{ borderColor: `${st.color}55`, boxShadow: `0 0 34px -18px ${st.color}` }}
            >
              <div className="absolute inset-y-0 right-0 w-1/2 opacity-60" style={{ background: `radial-gradient(80% 90% at 100% 50%, ${st.color}2e, transparent 70%)` }} />
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
                <Thumb3D avatar={{ ...s.me.avatar, [ITEM[SIGNATURE[st.id]].slot]: SIGNATURE[st.id] }} look={s.me.look} view={THUMB3D[ITEM[SIGNATURE[st.id]].slot] ?? 'portrait'} className="h-full w-full bg-[radial-gradient(circle_at_50%_30%,#3a3350,#1b1924)]" />
              </div>
              <div className="relative min-w-0 flex-1">
                <div className="display -mx-3 -my-2 truncate px-3 py-2 text-2xl leading-tight" style={{ color: st.color, textShadow: `0 0 10px ${st.color}77` }}>
                  {st.name}
                </div>
                <div className="truncate text-sm text-mute">{st.tagline}</div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 font-cond text-xs font-semibold tracking-wide text-ink/80 uppercase">
                  <span>
                    {have}/{items.length} im Besitz
                  </span>
                  {buyable > 0 && <span className="text-gold">{buyable} leistbar</span>}
                </div>
              </div>
              <Icon name="chevron" className="relative shrink-0 text-mute" />
            </motion.button>
          )
        })}
      </div>

      {upcoming.length > 0 && (
        <section className="mt-9">
          <div className="label mb-3">Als Nächstes freigeschaltet</div>
          <div className="space-y-2">
            {upcoming.map((i) => (
              <button key={i.id} className="flex w-full items-center gap-3 rounded-2xl bg-white/[.04] p-2.5 text-left" onClick={() => navigate(shopLink(i))}>
                <Thumb item={i} base={s.me.avatar} size={48} dim />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{i.name}</span>
                    <RarityTag item={i} />
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <Bar value={progress.level / i.minLevel!} color={RARITY[i.rarity].color} className="flex-1" />
                    <span className="font-cond text-xs font-semibold whitespace-nowrap text-mute">Level {i.minLevel}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-9">
        <div className="label mb-3">Belohnungen · nicht käuflich</div>
        <div className="grid grid-cols-3 gap-2">
          {rewards.map((i) => {
            const lock = lockReason(i, progress)
            return (
              <button key={i.id} className="rounded-2xl bg-white/[.04] p-2 text-center" onClick={() => navigate(shopLink(i))}>
                <Thumb item={i} base={s.me.avatar} size={72} dim={!!lock} className="mx-auto" />
                <div className="mt-1.5 truncate text-xs font-semibold">{i.name}</div>
                <div className={`truncate text-[11px] ${lock ? 'text-mute' : 'text-success'}`}>{lock ? lock.text : 'Freigeschaltet'}</div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

// ------------------------------------------------------------------ one store: fitting room + rack

function Store({ id, initialItem }: { id: StoreId; initialItem: string | null }) {
  const { s, owned, progress } = useWardrobe()
  const { act } = useGame()
  const confirm = useConfirm()
  const st = STORES.find((x) => x.id === id)!
  const initial = initialItem && ITEM[initialItem] && st.slots.includes(ITEM[initialItem].slot) ? ITEM[initialItem] : null
  const [slot, setSlot] = useState<Slot>(initial?.slot ?? st.slots[0])
  const [selected, setSelected] = useState<Item | null>(initial)
  const [busy, setBusy] = useState(false)
  const [bought, setBought] = useState<Item | null>(null)
  useEffect(() => {
    if (!bought) return
    const t = window.setTimeout(() => setBought(null), 1900)
    return () => window.clearTimeout(t)
  }, [bought])

  const worn = s.me.avatar
  const tryOn = selected ? { ...worn, [selected.slot]: selected.id } : worn
  const equip = async (i: Item) => {
    setBusy(true)
    const ok = await act((b) => b.updateProfile({ avatar: { ...worn, [i.slot]: i.id } }))
    setBusy(false)
    if (ok) {
      sfx.check()
      setSelected(null)
    }
  }
  const buy = async (i: Item) => {
    const yes = await confirm.ask(`${i.name} kaufen?`, `Kostet ${num(i.price)} Credits – danach hast du noch ${num(s.me.credits - i.price)}. Das Teil wird direkt angelegt.`, `Kaufen · ${num(i.price)}`)
    if (!yes) return
    setBusy(true)
    const ok = await act((b) => b.buyItem(i.id))
    if (ok) {
      sfx.coin()
      setBought(i)
      await act((b) => b.updateProfile({ avatar: { ...worn, [i.slot]: i.id } }), { silent: true })
      setSelected(null)
    }
    setBusy(false)
  }

  const action = (() => {
    if (!selected) return <p className="text-center text-sm text-mute">Tippe auf ein Teil, um es anzuprobieren.</p>
    const i = selected
    if (worn[i.slot] === i.id)
      return (
        <button className="btn btn-ghost w-full !py-4" disabled>
          <Icon name="check" size={18} /> Angelegt
        </button>
      )
    if (canWear(i, owned, progress))
      return (
        <button className="btn btn-success w-full !py-4 !text-lg" disabled={busy} onClick={() => equip(i)}>
          Anlegen
        </button>
      )
    const lock = lockReason(i, progress)
    if (lock)
      return (
        <div>
          <div className="mb-2 flex items-center justify-between font-cond text-sm font-semibold">
            <span className="flex items-center gap-1.5 text-mute">
              <Icon name="lock" size={14} /> {lock.text}
            </span>
            <span className="text-mute">
              {lock.have}/{lock.need}
            </span>
          </div>
          <Bar value={lock.have / lock.need} color={RARITY[i.rarity].color} />
          <p className="mt-2 text-xs text-mute">{i.minDuo ? 'Erledigt Missionen zusammen, um euer Duo-Level zu steigern.' : 'Schließe Missionen und Daily Quests ab, um aufzusteigen.'}</p>
        </div>
      )
    const missing = i.price - s.me.credits
    if (missing > 0)
      return (
        <div>
          <button className="btn btn-ghost w-full !py-4" disabled>
            <Icon name="coin" size={18} /> {num(i.price)} · dir fehlen {num(missing)}
          </button>
          <p className="mt-2 text-center text-xs text-mute">Missionen und Daily Quests bringen Credits.</p>
        </div>
      )
    return (
      <button className="btn btn-primary w-full !py-4 !text-lg" disabled={busy} onClick={() => buy(i)}>
        <Icon name="coin" size={19} strokeWidth={2.2} /> Kaufen · {num(i.price)}
      </button>
    )
  })()

  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-48">
      {/* fitting room */}
      <div className="relative overflow-hidden px-5 pt-[calc(var(--safe-top)+14px)] pb-6" style={{ background: `radial-gradient(90% 70% at 50% 35%, ${st.color}33, transparent 72%)` }}>
        <div className="flex items-center justify-between gap-3">
          <button className="grid h-11 w-11 place-items-center rounded-full bg-white/5" onClick={() => back('shop')} aria-label="Zurück">
            <Icon name="back" />
          </button>
          <div className="display -mx-3 -my-2 truncate px-3 py-2 text-xl" style={{ color: st.color, textShadow: `0 0 10px ${st.color}88` }}>
            {st.name}
          </div>
          <CreditsPill credits={s.me.credits} />
        </div>
        <div className="relative mx-auto mt-5 aspect-square w-56">
          <div className="absolute inset-0 rounded-full blur-2xl" style={{ background: `${st.color}55` }} />
          <motion.div initial={{ scale: 0.96, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="relative h-full w-full overflow-hidden rounded-[40px] border-2 border-white/10">
            <Character3D avatar={tryOn} look={s.me.look} focus={selected && ['top', 'tattoo', 'neck', 'build'].includes(selected.slot) ? 'torso' : selected?.slot === 'scene' ? 'body' : 'face'} className="h-full w-full" />
          </motion.div>
          {selected && worn[selected.slot] !== selected.id && (
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-midnight/85 px-3 py-1 font-cond text-xs font-bold tracking-widest uppercase">Anprobe</div>
          )}
        </div>
        <div className="mt-4 text-center">
          {selected ? (
            <>
              <div className="display text-3xl">{selected.name}</div>
              <div className="mt-1 flex justify-center gap-2">
                <RarityTag item={selected} />
                <span className="font-cond text-xs font-semibold tracking-wider text-mute uppercase">{SLOT_LABEL[selected.slot]}</span>
              </div>
            </>
          ) : (
            <div className="text-mute">{st.tagline}</div>
          )}
        </div>
      </div>

      {/* rack */}
      <div className="px-5">
        {st.slots.length > 1 && (
          <div role="tablist" aria-label="Kategorie" className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto">
            {st.slots.map((x) => (
              <button key={x} role="tab" aria-selected={slot === x} aria-pressed={slot === x} className="chip shrink-0" onClick={() => setSlot(x)}>
                {SLOT_LABEL[x]}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {itemsFor(slot).map((i) => {
            const isWorn = worn[i.slot] === i.id
            const mine = canWear(i, owned, progress)
            const lock = lockReason(i, progress)
            return (
              <button
                key={i.id}
                onClick={() => {
                  sfx.tap()
                  setSelected(selected?.id === i.id ? null : i)
                }}
                aria-pressed={selected?.id === i.id}
                aria-label={i.name}
                className={`relative rounded-2xl bg-white/[.04] p-2 text-left transition ${selected?.id === i.id ? 'ring-2 ring-ink' : ''}`}
                style={!isFree(i) ? { boxShadow: `inset 0 0 0 1px ${RARITY[i.rarity].color}44` } : undefined}
              >
                <Thumb item={i} base={worn} size={0} dim={!mine && !!lock} className="aspect-square w-full" />
                <div className="mt-1.5 truncate text-xs font-semibold">{i.name}</div>
                <div className="mt-0.5 flex items-center gap-1 font-cond text-[11px] font-bold tracking-wide uppercase">
                  {isWorn ? (
                    <span className="text-success">Angelegt</span>
                  ) : mine ? (
                    <span className="text-ink/70">{isFree(i) ? 'Gratis' : 'Im Besitz'}</span>
                  ) : lock ? (
                    <span className="flex items-center gap-0.5 text-mute">
                      <Icon name="lock" size={11} strokeWidth={2.4} /> {i.minLevel && progress.level < i.minLevel ? `Lv ${i.minLevel}` : lock.text}
                    </span>
                  ) : (
                    <span className={`flex items-center gap-0.5 ${i.price <= s.me.credits ? 'text-gold' : 'text-mute'}`}>
                      <Icon name="coin" size={11} strokeWidth={2.4} /> {num(i.price)}
                    </span>
                  )}
                </div>
                {!isFree(i) && <span className="absolute top-3 right-3 h-1.5 w-1.5 rounded-full" style={{ background: RARITY[i.rarity].color }} />}
              </button>
            )
          })}
        </div>
      </div>

      {/* action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-midnight via-midnight via-75% to-transparent px-5 pt-12 pb-[calc(var(--safe-bottom)+16px)]">
        <div className="mx-auto max-w-xl">{action}</div>
      </div>

      <AnimatePresence>
        {bought && (
          <motion.div className="pointer-events-none fixed inset-0 z-50 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-midnight/60 backdrop-blur-sm" />
            <motion.div className="relative text-center" initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
              <div className="label !text-gold">Neu in deiner Garderobe</div>
              <div className="display sunset-text mt-1 text-6xl">Gekauft</div>
              <div className="display mt-2 text-2xl">{bought.name}</div>
              <div className="mt-2 flex justify-center">
                <RarityTag item={bought} />
              </div>
            </motion.div>
            {Array.from({ length: 10 }, (_, n) => (
              <motion.span
                key={n}
                className="absolute text-gold"
                initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
                animate={{ x: Math.cos((n / 10) * Math.PI * 2) * 150, y: Math.sin((n / 10) * Math.PI * 2) * 150, opacity: 0, scale: 1.1 }}
                transition={{ duration: 1.1, ease: 'easeOut' }}
              >
                <Icon name="coin" size={22} strokeWidth={2.2} />
              </motion.span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      {confirm.node}
    </div>
  )
}

function RarityTag({ item }: { item: Item }) {
  if (isFree(item)) return null
  const r = RARITY[item.rarity]
  return (
    <span className="rounded-md px-1.5 py-0.5 font-cond text-[10px] font-bold tracking-widest uppercase" style={{ color: r.color, background: `${r.color}1f` }}>
      {r.label}
    </span>
  )
}

function Thumb({ item, base, size, dim, className = '' }: { item: Item; base: Record<string, string>; size: number; dim?: boolean; className?: string }) {
  const look = useSnap().me.look
  const view = THUMB3D[item.slot]
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-xl bg-asphalt ${className}`} style={size ? { width: size, height: size } : undefined}>
      {view ? (
        <Thumb3D avatar={{ ...(base as AvatarConfig), [item.slot]: item.id }} look={look} view={view} className={`h-full w-full ${dim ? 'opacity-45 grayscale-[.5]' : ''}`} />
      ) : (
        <AvatarArt config={{ ...base, [item.slot]: item.id }} view={FACE_SLOTS.includes(item.slot) ? 'face' : 'full'} className={`h-full w-full ${dim ? 'opacity-45 grayscale-[.5]' : ''}`} />
      )}
      {dim && (
        <span className="absolute inset-0 grid place-items-center text-ink/90">
          <Icon name="lock" size={size && size < 56 ? 16 : 20} strokeWidth={2.2} />
        </span>
      )}
    </div>
  )
}
