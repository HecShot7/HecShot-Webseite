import { useEffect, useState } from 'react'

/** Tiny hash router – works on any static host and keeps the back button meaningful. */
export interface Route {
  path: string[]
  query: URLSearchParams
}

function parse(): Route {
  const raw = location.hash.replace(/^#\/?/, '')
  const [p, q] = raw.split('?')
  return { path: p ? p.split('/').map(decodeURIComponent) : [], query: new URLSearchParams(q ?? '') }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => setRoute(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

let depth = 0
window.addEventListener('popstate', () => (depth = Math.max(0, depth - 1)))

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const hash = '#/' + to.replace(/^\/+/, '')
  if (opts.replace) history.replaceState(null, '', hash)
  else {
    history.pushState(null, '', hash)
    depth++
  }
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function back(fallback = 'world') {
  if (depth > 0) history.back()
  else navigate(fallback, { replace: true })
}
