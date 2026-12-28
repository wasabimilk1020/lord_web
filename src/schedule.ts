export function hasSchedule(times: string[][]): boolean {
  return times.some(row => row.some(Boolean))
}
