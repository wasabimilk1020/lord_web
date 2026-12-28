export const groupNames = ['던전', '루틴', '세팅', '묶음'] as const
export const numericFields = ['x', 'y', 'xRange', 'yRange', 'charging'] as const
export type NumericField = typeof numericFields[number]
export type TextField = 'name' | 'subgroup' | 'display_name' | 'commands' | NumericField
type Config = Partial<Record<NumericField, number>> & { subgroup?: string; display_name?: string; commands?: string[] }
export type ConfigGroup = { name: string; rows: { name: string; config: Config }[] }
export type ButtonConfig = { groups: ConfigGroup[]; versions: Record<string, string> }
export type DraftRow = Record<TextField, string>
export type DraftGroup = { name: string; rows: DraftRow[] }
export const emptyRow = (): DraftRow => ({
  name: '', subgroup: '', display_name: '', x: '0', y: '0',
  xRange: '0', yRange: '0', charging: '0', commands: '',
})

export function makeDraft(groups: ConfigGroup[]): DraftGroup[] {
  const result = groups.map(g => ({
    name: g.name,
    rows: g.rows.map(({name, config}) => ({
      ...emptyRow(), name,
      subgroup: config.subgroup ?? '', display_name: config.display_name ?? '',
      x: String(config.x ?? 0), y: String(config.y ?? 0),
      xRange: String(config.xRange ?? 0), yRange: String(config.yRange ?? 0),
      charging: String(config.charging ?? 0), commands: config.commands?.join(', ') ?? '',
    })),
  }))
  for (const name of groupNames) if (!result.some(g => g.name === name)) result.push({name, rows: []})
  return result
}

export function serializeDraft(groups: DraftGroup[]): ConfigGroup[] {
  const seen = new Set<string>()
  return groups.map(group => ({
    name: group.name,
    rows: group.rows.map(row => {
      const name = row.name.trim()
      if (!name || name.length > 100) throw new Error(group.name + ': 버튼 이름을 확인해 주세요.')
      if (seen.has(name) || name === 'status_check_button') throw new Error('중복 또는 예약된 버튼 이름: ' + name)
      seen.add(name)
      if (group.name === '묶음') return {name, config: {commands: row.commands.split(',').map(s => s.trim())}}
      const config: Config = {}
      for (const key of numericFields) {
        const text = row[key].trim()
        const value = Number(text)
        if (!/^-?\d+$/.test(text) || !Number.isSafeInteger(value)) throw new Error(name + ': ' + key + ' 값은 정수여야 합니다.')
        config[key] = value
      }
      if (name === '희귀분해ON' && (config.charging! < 1 || config.charging! > 7)) throw new Error('희귀분해ON 조건 값은 1~7이어야 합니다.')
      if (name === '희귀분해OFF') config.charging = 0
      if (row.subgroup.trim()) config.subgroup = row.subgroup.trim()
      if (row.display_name.trim()) config.display_name = row.display_name.trim()
      return {name, config}
    }),
  }))
}

export function moveRow(rows: DraftRow[], index: number, direction: number) {
  const next = index + direction
  if (index < 0 || next < 0 || next >= rows.length || index >= rows.length) return rows
  const reordered = [...rows]
  ;[reordered[index], reordered[next]] = [reordered[next], reordered[index]]
  return reordered
}
