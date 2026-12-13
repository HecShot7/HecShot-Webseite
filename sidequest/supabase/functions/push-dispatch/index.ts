// SIDEQUEST – push dispatcher (Supabase Edge Function, Deno).
//
// Drains public.push_outbox and delivers each entry as an encrypted Web Push
// message to the player's registered devices. The database decides WHAT is
// pushed (settings, quiet hours, muted chats, blocks); this function only
// delivers. It is woken by the database right after something is queued
// (pg_net) and, as a safety net, by a schedule every minute.
//
// Secrets (supabase secrets set …) – never shipped to the browser:
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: or https: contact)
//   PUSH_DISPATCH_SECRET   shared with the database (vault: push_dispatch_secret)
// Provided by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

interface Device { endpoint: string; p256dh: string; auth: string }
interface Push { id: string; title: string; body: string; url: string; tag: string; devices: Device[] }

const env = (k: string) => {
  const v = Deno.env.get(k)
  if (!v) throw new Error(`missing secret ${k}`)
  return v
}

webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
const SECRET = env('PUSH_DISPATCH_SECRET')

/** constant-time comparison, so the secret can't be guessed byte by byte */
function same(a: string, b: string) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  if (x.length !== y.length) return false
  let d = 0
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]
  return d === 0
}

async function deliver(p: Push, gone: Set<string>): Promise<boolean> {
  const payload = JSON.stringify({ title: p.title, body: p.body, url: p.url, tag: p.tag })
  let delivered = p.devices.length === 0 // nothing to do counts as done
  await Promise.all(
    p.devices.map(async (d) => {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, {
          TTL: 60 * 60 * 12,
          urgency: p.tag.startsWith('chat-') ? 'high' : 'normal',
          topic: p.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || undefined,
        })
        delivered = true
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          gone.add(d.endpoint) // device uninstalled or revoked permission
          delivered = true
        } else {
          console.error('push failed', status ?? String(e))
        }
      }
    }),
  )
  return delivered
}

Deno.serve(async (req) => {
  const key = req.headers.get('x-push-secret') ?? ''
  if (req.method !== 'POST' || !same(key, SECRET)) return new Response('forbidden', { status: 403 })

  let sent = 0
  const started = Date.now()
  // keep draining while there is work, but stay well inside the function time limit
  while (Date.now() - started < 20_000) {
    const { data, error } = await db.rpc('claim_push_batch', { p_limit: 100 })
    if (error) return new Response(error.message, { status: 500 })
    const batch = (data ?? []) as Push[]
    if (batch.length === 0) break
    const gone = new Set<string>()
    const done: string[] = []
    for (const p of batch) if (await deliver(p, gone)) done.push(p.id)
    const fin = await db.rpc('finish_push_batch', { p_sent: done, p_gone: [...gone] })
    if (fin.error) return new Response(fin.error.message, { status: 500 })
    sent += done.length
    if (batch.length < 100) break
  }
  return Response.json({ sent })
})
