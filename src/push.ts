import type { Request } from './types'

export type PushMode = 'normal' | 'silent' | 'off'
export type PushStatus = { publicKey: string; mode: PushMode }

export function pushUnavailable() {
  if (!window.isSecureContext) return 'HTTPS 주소에서 접속해 주세요.'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return '이 브라우저는 푸시 알림을 지원하지 않습니다. 모바일에서는 설치한 웹 앱을 이용해 주세요.'
  return ''
}

export async function pushRegistration() {
  const unavailable = pushUnavailable()
  if (unavailable) throw new Error(unavailable)
  let timer = 0
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('서비스 워커가 준비되지 않았습니다. 새로고침 후 다시 시도해 주세요.')), 10000)
      }),
    ])
  } finally { window.clearTimeout(timer) }
}

export function publicKeyBytes(key: string) {
  const binary = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4))
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
  if (bytes.length !== 65 || bytes[0] !== 4) throw new Error('서버의 푸시 공개 키가 올바르지 않습니다.')
  return bytes
}

function usesKey(sub: PushSubscription, key: Uint8Array) {
  const current = sub.options.applicationServerKey
  return current !== null && new Uint8Array(current).length === key.length &&
    new Uint8Array(current).every((v, i) => v === key[i])
}

export async function readPushStatus(reg: ServiceWorkerRegistration, request: Request) {
  const subscription = await reg.pushManager.getSubscription()
  const status = await request<PushStatus>({action: 'push_status', endpoint: subscription?.endpoint ?? null})
  if (!status) throw new Error('푸시 설정을 불러오지 못했습니다.')
  return status
}

export async function changePushMode(reg: ServiceWorkerRegistration, request: Request, status: PushStatus, mode: PushMode) {
  if (mode !== 'off') {
    // 클릭 이벤트에서 권한을 요청해야 하므로 다른 비동기 작업 전에 실행한다.
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (permission !== 'granted') throw new Error('브라우저/스마트폰 설정에서 알림 권한을 허용해 주세요.')
  }
  let subscription = await reg.pushManager.getSubscription()
  if (mode === 'off') {
    if (subscription) {
      await request({action: 'push_remove', endpoint: subscription.endpoint})
      // 서버의 전송부터 중지한다. 브라우저 구독이 남더라도 전송 대상은 아니다.
      await subscription.unsubscribe().catch(() => false)
    }
    return { ...status, mode }
  }
  const key = publicKeyBytes(status.publicKey)
  if (subscription && !usesKey(subscription, key)) {
    // 서버 키가 변경된 경우에만 기존 구독을 해제하고 새로 등록한다.
    await request({action: 'push_remove', endpoint: subscription.endpoint})
    if (!await subscription.unsubscribe()) throw new Error('이전 푸시 구독을 해제할 수 없습니다.')
    subscription = null
  }
  subscription ??= await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: key})
  const saved = await request<{mode: PushMode}>({action: 'push_register', subscription: subscription.toJSON(), mode})
  if (saved?.mode !== mode) throw new Error('푸시 설정 저장을 확인하지 못했습니다.')
  return { ...status, mode }
}

export async function sendTestPush(reg: ServiceWorkerRegistration, request: Request) {
  const subscription = await reg.pushManager.getSubscription()
  if (!subscription) throw new Error('이 기기의 푸시 알림을 먼저 등록해 주세요.')
  await request({action: 'push_test', endpoint: subscription.endpoint})
}
