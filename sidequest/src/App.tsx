import { lazy, Suspense, useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useGame } from './lib/store'
import { navigate, useRoute } from './lib/router'
import { prefs } from './lib/prefs'
import { syncPush } from './lib/push'
import { vapidPublicKey } from './lib/backend/config'
import { Auth, Boot, Loading } from './screens/Boot'
import { World } from './screens/World'
import { BottomNav, OfflineBanner, Toasts, type Tab } from './components/Chrome'
import { MissionCompleteLayer } from './components/MissionComplete'

const Onboarding = lazy(() => import('./screens/Onboarding').then((m) => ({ default: m.Onboarding })))
const Quests = lazy(() => import('./screens/Quests').then((m) => ({ default: m.Quests })))
const Crew = lazy(() => import('./screens/Crew').then((m) => ({ default: m.Crew })))
const Player = lazy(() => import('./screens/Player').then((m) => ({ default: m.Player })))
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })))
const MissionDetail = lazy(() => import('./screens/MissionDetail').then((m) => ({ default: m.MissionDetail })))
const Phone = lazy(() => import('./screens/Phone').then((m) => ({ default: m.Phone })))
const Chat = lazy(() => import('./screens/Phone').then((m) => ({ default: m.Chat })))
const Shop = lazy(() => import('./screens/Shop').then((m) => ({ default: m.Shop })))
const Story = lazy(() => import('./screens/Story').then((m) => ({ default: m.Story })))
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
  if (!snap.me.onboarded) return <Root><Suspense fallback={<Loading />}><Onboarding /></Suspense></Root>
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
  const { backend, mode } = useGame()
  useEffect(() => {
    if (!backend || mode === 'demo') return
    return syncPush((d) => backend.registerPush(d), vapidPublicKey())
  }, [backend, mode])
  const [head, id] = route.path
  const tab: Tab = (TABS as string[]).includes(head) ? (head as Tab) : 'world'
  const overlay = head === 'mission' || head === 'new' || head === 'chat' || head === 'settings' || head === 'shop' || head === 'board' || head === 'erfolge' || head === 'story' ? head : null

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
          <Suspense fallback={<Loading />}>
            {base === 'quests' && <Quests />}
            {base === 'phone' && <Phone />}
            {base === 'crew' && <Crew />}
            {base === 'player' && <Player />}
          </Suspense>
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
            <Suspense fallback={<Loading />}>
              {overlay === 'mission' && id && <MissionDetail id={id} />}
              {overlay === 'chat' && id && <Chat id={id} />}
              {overlay === 'settings' && <Settings />}
            </Suspense>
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
            {overlay === 'story' && (
              <Suspense fallback={<Loading text="Lade Story …" />}>
                <Story />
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
