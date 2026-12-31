import type { Command, Group, Pc } from './types'

export function oppositeToggle(name: string): string {
  if (name.endsWith('ON')) return name.slice(0, -2) + 'OFF'
  if (name.endsWith('OFF')) return name.slice(0, -3) + 'ON'
  if (name.endsWith('on')) return name.slice(0, -2) + 'off'
  if (name.endsWith('off')) return name.slice(0, -3) + 'on'
  return ''
}

export function isRunning(pc: Pc, cmd: Command) {
  const running = (name: string) => pc.running.includes(name) || pc.running.includes(oppositeToggle(name))
  return running(cmd.name) || !!cmd.members?.some(running)
}

type Entry = {key: string; cmd?: Command; off?: Command; subgroup?: string; items?: Command[]}
export function commandEntries(group: Group): Entry[] {
  const output: Entry[] = []
  const seen = new Set<string>()
  for (const cmd of group.buttons) {
    if (seen.has(cmd.name)) continue
    if (cmd.subgroup) {
      const items = group.buttons.filter(c => c.subgroup === cmd.subgroup)
      items.forEach(c => seen.add(c.name))
      output.push({key: cmd.subgroup, subgroup: cmd.subgroup, items})
      continue
    }
    const on = /(?:ON|on)$/.test(cmd.name) ? cmd :
      group.buttons.find(c => c.name === oppositeToggle(cmd.name) && !c.subgroup)
    const off = on && group.buttons.find(c => c.name === oppositeToggle(on.name) && !c.subgroup)
    if (on && off) {
      seen.add(on.name); seen.add(off.name)
      output.push({key: on.name, cmd: on, off})
    } else {seen.add(cmd.name); output.push({key: cmd.name, cmd})}
  }
  return output
}
