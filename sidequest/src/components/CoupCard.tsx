import { useState } from 'react'
import { useGame, useSnap } from '../lib/store'
import { navigate } from '../lib/router'
import { Icon } from './Icon'
import { Bar } from './ui'
import { sfx } from '../lib/sfx'
import { num } from '../lib/format'
import { coupName } from '../game/coup'

function left(endsAt: string) {
  const ms = Date.parse(endsAt) - Date.now()
  if (ms <= 0) return 'endet jetzt'
  const d = Math.floor(ms / 864e5)
  const h = Math.floor((ms % 864e5) / 36e5)
  return d > 0 ? `noch ${d} T ${h} Std` : `noch ${h} Std`
}

/** weekly shared goal for the player and their crew; progress and rewards come from the server */
export function CoupCard({ compact = false }: { compact?: boolean }) {
  const s = useSnap()
  const { act, toast } = useGame()
  const [busy, setBusy] = useState(false)
  const c = s.coup
  const theme = coupName(c.week)
  const done = c.total >= c.goal
  const canClaim = done && !c.claimed && c.mine > 0

  const claim = async () => {
    setBusy(true)
    const r = await act((b) => b.claimCrewCoup())
    setBusy(false)
    if (r && !('alreadyClaimed' in r)) {
      sfx.complete()
      toast({ title: `Coup „${theme.name}“ geschafft · +${r.xp} XP · +${num(r.credits)} Credits`, tone: 'success' })
    }
  }

  return (
    <section className="panel relative overflow-hidden rounded-[26px] p-5" aria-label="Crew-Coup" data-testid="coup">
      <div className="pointer-events-none absolute -top-14 -left-10 h-36 w-36 rounded-full bg-violet/25 blur-3xl" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <div className="label !text-violet">Crew-Coup · diese Woche</div>
          <h2 className="display mt-1 text-3xl leading-none">{theme.name}</h2>
          {!compact && <p className="mt-1.5 text-sm text-mute">{theme.line}</p>}
        </div>
        <div className="shrink-0 rounded-full bg-white/5 px-3 py-1 font-cond text-xs font-bold tracking-wider text-mute uppercase">{left(c.endsAt)}</div>
      </div>

      <div className="relative mt-4 flex items-baseline justify-between">
        <div className="font-display text-2xl">
          {Math.min(c.total, c.goal)}
          <span className="text-mute"> / {c.goal}</span>
        </div>
        <div className="text-xs text-mute">
          davon du: <b className="text-ink">{c.mine}</b>
        </div>
      </div>
      <Bar value={c.total / c.goal} color={done ? 'var(--color-success)' : 'var(--color-violet)'} className="relative mt-2" height={8} />

      <div className="relative mt-3 flex items-center gap-3 text-sm">
        <span className="flex items-center gap-1 text-gold"><Icon name="xp" size={16} /> +{c.xp} XP</span>
        <span className="flex items-center gap-1 text-sunset"><Icon name="coin" size={16} /> +{num(c.credits)}</span>
        <span className="ml-auto text-xs text-mute">{c.crew === 0 ? 'Solo' : `${c.crew} in deiner Crew`}</span>
      </div>

      {!compact && (
        <p className="relative mt-3 text-xs leading-relaxed text-mute">
          Jede belohnte Mission von dir oder deiner Crew zählt. Größere Crew = größerer Coup und mehr Beute. Wer mindestens eine Mission beigetragen hat, kassiert.
        </p>
      )}

      <div className="relative mt-4">
        {c.claimed ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-success/15 py-3 font-cond font-bold tracking-wider text-success uppercase">
            <Icon name="check" size={18} /> Beute kassiert
          </div>
        ) : canClaim ? (
          <button className="btn btn-primary w-full" disabled={busy} onClick={claim}>
            Beute kassieren
          </button>
        ) : done ? (
          <div className="text-center text-sm text-mute">Ziel erreicht – schließ selbst eine Mission ab, um mitzukassieren.</div>
        ) : (
          <button className="btn btn-ghost w-full" onClick={() => navigate(c.crew === 0 ? 'crew' : 'board')}>
            {c.crew === 0 ? 'Crew holen für mehr Beute' : `Noch ${c.goal - c.total} Missionen – los`}
          </button>
        )}
      </div>
    </section>
  )
}
