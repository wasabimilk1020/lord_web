import { useCallback, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { Ack, Payload, Snapshot, ServerError } from './types'

function mergeErrors(old: ServerError[], incoming: ServerError[]) {
  const combined=new Map(old.map(item=>[item.id,item]))
  for(const item of incoming) combined.set(item.id,item)
  return [...combined.values()].sort((a,b)=>a.time.localeCompare(b.time)).slice(-10)
}

export function useConnection(token: string) {
  const ref = useRef<Socket | null>(null)
  const [state, setState] = useState<Snapshot | null>(null)
  const [endedByPc, setEndedByPc] = useState<Record<string, string[]>>({})
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const [serverErrors, setServerErrors] = useState<ServerError[]>([])
  useEffect(() => {
    if (!token) return
    const socket = io({
      auth: { token }, transports: ['polling'], autoConnect: false,
      reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 5000,
    })
    ref.current = socket
    let previous: Snapshot | null = null
    let ended: Record<string, string[]> = {}
    const applySnapshot = (next: Snapshot | null) => {
      const updated: Record<string, string[]> = {}
      for (const pc of next?.pcs ?? []) {
        if (!pc.online) continue
        const old = previous?.pcs.find(p => p.id === pc.id)
        if (!old?.online) continue
        const removed = old.running.filter(name => !pc.running.includes(name))
        const added = pc.running.some(name => !old.running.includes(name))
        updated[pc.id] = removed.length ? removed : added ? [] : ended[pc.id] ?? []
      }
      previous = next
      ended = updated
      setEndedByPc(updated)
      setState(next)
      if(next?.serverErrors) setServerErrors(old=>mergeErrors(old,next.serverErrors!))
    }
    let pending = false
    let version = 0
    const refreshSnapshot = () => {
      if (!socket.connected || pending) return
      pending = true
      const requestedVersion = version
      socket.timeout(10000).emit('request', {action: 'snapshot'}, (err: Error | null, ack: Ack<Snapshot>) => {
        pending = false
        if (!socket.connected || requestedVersion !== version) return
        if (!err && ack?.ok) {
          applySnapshot(ack.data)
          setError('')
        } else setError('서버 상태를 불러오지 못했어. 다시 연결해 주세요.')
      })
    }
    const refreshOnReturn = () => {
      if (document.visibilityState !== 'visible') return
      if (socket.connected) refreshSnapshot()
      else socket.connect()
    }
    socket.on('connect', () => {
      setConnected(true)
      setError('')
      refreshSnapshot()
    })
    document.addEventListener('visibilitychange', refreshOnReturn)
    window.addEventListener('focus', refreshOnReturn)
    const timer=window.setInterval(refreshSnapshot,60000)
    socket.on('server_error',(item:ServerError)=>setServerErrors(old=>mergeErrors(old,[item])))
    socket.on('state', (next: Snapshot) => { if (socket.connected) { version++; applySnapshot(next) } })
    socket.on('disconnect', () => { version++; pending = false; setConnected(false); applySnapshot(null) })
    socket.on('connect_error', (err: Error) => {
      setConnected(false)
      applySnapshot(null)
      setError(err.message === 'Connection rejected by server' ? '접속 키가 올바르지 않거나 접속 한도를 초과했어요.' : '서버에 연결할 수 없어요. 접속 키와 서버 상태를 확인해 주세요.')
    })
    socket.connect()
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshOnReturn)
      window.removeEventListener('focus', refreshOnReturn)
      socket.removeAllListeners()
      socket.disconnect()
      if (ref.current === socket) ref.current = null
    }
  }, [token])
  const request = useCallback(async <T,>(payload: Payload): Promise<T> => {
    const socket = ref.current
    if (!socket?.connected) throw new Error('서버에 연결되어 있지 않습니다. 명령을 전송하지 않았습니다.')
    let ack: Ack<T>
    try {
      // 연결이 끊기거나 응답이 늦어도 명령을 다시 보내지 않는다.
      ack = await socket.timeout(60000).emitWithAck('request', payload)
    } catch {
      throw new Error('응답을 확인하지 못했습니다. 명령을 재전송하지 말고 실행 상태를 확인하세요.')
    }
    if (!ack?.ok) throw new Error(ack?.error || '요청 실패')
    return ack.data
  }, [])
  const reconnect = useCallback(() => ref.current?.connect(), [])
  const logout = useCallback(() => {
    ref.current?.disconnect()
    setConnected(false)
    setState(null)
    setEndedByPc({})
    setServerErrors([])
    setError('')
  }, [])
  return {endedByPc, serverErrors, state: token && connected ? state : null, connected: !!token && connected, error, request, reconnect, logout}
}
