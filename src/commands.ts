import type { Command, Pc } from './types'

export function isRunning(pc: Pc, cmd: Command) {
  const opposite = cmd.name.endsWith('ON') ? cmd.name.slice(0, -2) + 'OFF' : cmd.name.endsWith('OFF') ? cmd.name.slice(0, -3) + 'ON' : ''
  return pc.running.includes(cmd.name) || pc.running.includes(opposite) || !!cmd.members?.some(n => pc.running.includes(n) || pc.running.includes(n.endsWith('ON') ? n.slice(0, -2) + 'OFF' : n.endsWith('OFF') ? n.slice(0, -3) + 'ON' : n))
}
