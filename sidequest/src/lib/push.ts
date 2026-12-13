// Web Push on this device: permission, subscription, and the platform quirks.
import type { PushDevice } from './backend/types'

export type PushSupport =
  | 'ok'
  | 'unsupported' // browser has no Push API
  | 'ios-install' // iOS/iPadOS: push only works for apps added to the home screen
  | 'frame' // embedded preview: service workers are blocked

export function pushSupport(): PushSupport {
  if (window.top !== window) return 'frame'
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  if (ios && !standalone) return 'ios-install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return 'ok'
}

export const pushPermission = (): NotificationPermission => ('Notification' in window ? Notification.permission : 'denied')

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration()
  if (existing) return existing
  return navigator.serviceWorker.register('./sw.js')
}

/** the current push subscription of this browser, if any */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'ok') return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

const b64url = (buf: ArrayBuffer | null) =>
  buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ''

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

/** a short, non-identifying label so players can tell their devices apart */
export function deviceLabel(): string {
  const ua = navigator.userAgent
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Gerät'
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ''
  return br ? `${os} · ${br}` : os
}

/**
 * Asks for permission and subscribes this browser. With no VAPID key (demo),
 * only permission is requested and a local pseudo-endpoint is returned.
 */
export async function subscribe(vapidKey: string): Promise<PushDevice> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Benachrichtigungen sind im Browser blockiert – erlaube sie in den Website-Einstellungen' : 'Keine Erlaubnis erteilt')
  const reg = await registration()
  if (!vapidKey) return { endpoint: 'local:' + Date.now().toString(36), p256dh: '', auth: '', device: deviceLabel() }
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) }))
  return { endpoint: sub.endpoint, p256dh: b64url(sub.getKey('p256dh')), auth: b64url(sub.getKey('auth')), device: deviceLabel() }
}

export async function unsubscribe(): Promise<string | null> {
  const sub = await currentSubscription()
  if (!sub) return null
  const endpoint = sub.endpoint
  await sub.unsubscribe()
  return endpoint
}

/** shows a system notification from this browser (demo mode and test pushes) */
export async function localPush(p: { title: string; body: string; url: string; tag: string }) {
  const opts: NotificationOptions = { body: p.body, tag: p.tag, icon: './icons/icon-192.png', badge: './icons/badge-96.png', data: { url: p.url } }
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (reg) await reg.showNotification(p.title, opts)
  else new Notification(p.title, opts)
}

/**
 * Keeps the server's record in step with this browser: re-registers an existing
 * subscription (e.g. after signing in with another account) and follows the
 * service worker's request when the browser rotates the subscription.
 */
export function syncPush(register: (d: PushDevice) => Promise<void>, vapidKey: string): () => void {
  if (pushSupport() !== 'ok' || !vapidKey) return () => undefined
  const again = () => {
    if (pushPermission() !== 'granted') return
    void subscribe(vapidKey).then(register).catch(() => undefined)
  }
  void currentSubscription().then((s) => s && again())
  const onMsg = (e: MessageEvent) => e.data?.type === 'push-resubscribe' && again()
  navigator.serviceWorker.addEventListener('message', onMsg)
  return () => navigator.serviceWorker.removeEventListener('message', onMsg)
}
