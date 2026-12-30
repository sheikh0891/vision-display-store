/** Midnight in Dakar (UTC), not the visitor's local timezone. */
export const NEW_YEAR_YEAR = 2027
export const NEW_YEAR_TARGET = Date.parse('2027-01-01T00:00:00Z')

export function newYearCountdown(now: number) {
  const total = Math.max(0, Math.ceil((NEW_YEAR_TARGET - now) / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
    complete: total === 0,
  }
}
