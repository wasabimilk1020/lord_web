export type Command = { name: string; label: string; subgroup?: string; members?: string[] }
export type Group = { name: string; buttons: Command[] }
export type Pc = {
  id: string; online: boolean; accountKnown?: boolean; characters: string[]; selected: string[]
  running: string[]; logs: Record<string, { time: string; message: string }>
  groups: Group[]; rareMask: number | null; interval: number; status: [string, string] | null
}
export type HistoryRow = [number, string, string, string, string, string, string]
export type DiamondRow = [string, string, string, number | null, string | null]
export type ServerError = {id: string; event: string; message: string; time: string}
export type Snapshot = {
  pcs: Pc[]; errors: HistoryRow[]; alerts: boolean; times: string[][]
  routines: [string, string][][]; dungeons: { options: Record<string, Record<string, string>>; selected: Record<string, string> }
  today: string; historyRev: number; diamondRev: number; imageRev: number
  resultLabels: Record<string, string>; failureResults: string[]; excludedButtons?: string[]; serverErrors?: ServerError[]
}
export type Payload = { action: string; [key: string]: unknown }
export type Ack<T> = { ok: true; data: T } | { ok: false; error: string }
export type Request = <T>(payload: Payload) => Promise<T | undefined>
export type Mutate = (payload: Payload, message?: string) => Promise<boolean>
export type ImageItem = {name: string; time: string}
