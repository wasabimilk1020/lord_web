import { useSyncExternalStore } from 'react'

const query = '(min-width: 820px) and (pointer: fine)'
function subscribe(callback: () => void) {
  const media=window.matchMedia(query)
  media.addEventListener('change',callback)
  return ()=>media.removeEventListener('change',callback)
}
export function useDesktop() {
  return useSyncExternalStore(subscribe,()=>window.matchMedia(query).matches,()=>false)
}
