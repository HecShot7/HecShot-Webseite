import { lazy, Suspense, useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useGame } from './lib/store'
import { navigate, useRoute } from './lib/router'
import { prefs } from './lib/prefs'
import { Auth, Boot, Loading } from './screens/Boot'
import { Onboarding } from './screens/Onboarding'
import { World } from './screens/World'
import { Quests } from './screens/Quests'
import { Phone, Chat } from './screens/Phone'
import { Crew } from './screens/Crew'
import { Player } from './screens/Player'
import { Settings } from './screens/Settings'
import { MissionDetail } from './screens/MissionDetail'
import { BottomNav, OfflineBanner, Toasts, type Tab } from './components/Chrome'
import { MissionCompleteLayer } from './components/MissionComplete'

const Shop = lazy(() => import('./screens/Shop').then((m) => ({ default: m.Shop })))
const Board = lazy(() => import('./screens/Board').then((m) => ({ default: m.Board })))
const Achievements = lazy(() => import('./screens/Achievements').then((m) => ({ default: m.Achievements })))
const MissionEditor = lazy(() => import('./screens/MissionEditor').then((m) => ({ default: m.MissionEditor })))
const TABS: Tab[] = ['world', 'quests', 'phone', 'crew', 'player']

export function App() {
  const { phase, snap, loadError, refresh, leaveMode } = useGame()

  if (phase === 'boot') return <Root><Boot /></Root>
  if (phase === 'auth') return <Root><Auth /></Root>
  if (!snap) {
    if (loadError)
      return (
        <Root>
          <div className="grid min-h-dvh place-items-center p-8 text-center">
            <div>
              <h1 className="display text-4xl">Verbindung verloren</h1>
              <p className="mt-3 text-mute">{loadError}</p>
              <div className="mt-6 flex justify-center gap-3">
                <button className="btn btn-primary" onClick={() => void refresh()}>Erneut versuchen</button>
                <button className="btn btn-ghost" onClick={() => void leaveMode()}>Abmelden</button>
              </div>
            </div>
          </div>
        </Root>
      )
    return <Root><Loading /></Root>
  }
  if (!snap.me.onboarded) return <Root><Onboarding /></Root>
  return <Root><Shell /></Root>
}

function Root({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toasts />
      <OfflineBanner />
      <MissionCompleteLayer />
    </>
  )
}

function Shell() {
  const route = useRoute()
  const [head, id] = route.path
  const tab: Tab = (TABS as string[]).includes(head) ? (head as Tab) : 'world'
  const overlay = head === 'mission' || head === 'new' || head === 'chat' || head === 'settings' || head === 'shop' || head === 'board' || head === 'erfolge' ? head : null

  // normalise unknown routes
  useEffect(() => {
    if (!head) navigate(prefs().startScreen, { replace: true })
  }, [head])

  // remember which tab was underneath an overlay
  const base: Tab = overlay ? ((sessionStorage.getItem('sq-tab') as Tab) ?? 'world') : tab
  useEffect(() => {
    if (!overlay) sessionStorage.setItem('sq-tab', tab)
  }, [overlay, tab])

  return (
    <>
      <div aria-hidden={!!overlay || base !== 'world'} className={base === 'world' ? '' : 'invisible pointer-events-none'}>
        <World visible={base === 'world' && !overlay} />
      </div>
      {base !== 'world' && (
        <div className={overlay ? 'hidden' : ''}>
          {base === 'quests' && <Quests />}
          {base === 'phone' && <Phone />}
          {base === 'crew' && <Crew />}
          {base === 'player' && <Player />}
        </div>
      )}
      {!overlay && <BottomNav active={base} />}
      <AnimatePresence>
        {overlay && (
          <motion.div
            key={overlay + (id ?? '')}
            className="fixed inset-0 z-30 overflow-y-auto bg-midnight"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.22 }}
          >
            {overlay === 'mission' && id && <MissionDetail id={id} />}
            {overlay === 'chat' && id && <Chat id={id} />}
            {overlay === 'settings' && <Settings />}
            {overlay === 'shop' && (
              <Suspense fallback={<Loading text="Lade Shop …" />}>
                <Shop store={id} item={route.query.get('item')} />
              </Suspense>
            )}
            {overlay === 'board' && (
              <Suspense fallback={<Loading text="Lade Aufträge …" />}>
                <Board cat={id} />
              </Suspense>
            )}
            {overlay === 'erfolge' && (
              <Suspense fallback={<Loading text="Lade Erfolge …" />}>
                <Achievements />
              </Suspense>
            )}
            {overlay === 'new' && (
              <Suspense fallback={<Loading text="Lade Editor …" />}>
                <MissionEditor />
              </Suspense>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
