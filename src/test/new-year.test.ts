import { describe, expect, it } from 'vitest'
import { newYearCountdown } from '@/lib/new-year'

describe('Nouvel An à minuit à Dakar', () => {
  it('compte les jours, heures, minutes et secondes jusqu’au 1er janvier 2027', () => {
    expect(newYearCountdown(Date.parse('2026-12-30T23:25:00Z'))).toEqual({ days: 1, hours: 0, minutes: 35, seconds: 0, complete: false })
  })
  it('conserve la dernière seconde avant minuit', () => {
    expect(newYearCountdown(Date.parse('2026-12-31T23:59:59.500Z')).seconds).toBe(1)
  })
  it('passe aux vœux à minuit', () => {
    expect(newYearCountdown(Date.parse('2027-01-01T00:00:00Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, complete: true })
  })
  it('reste à zéro après le Nouvel An, sans compteur négatif ni nouvelle cible', () => {
    expect(newYearCountdown(Date.parse('2027-01-02T12:00:00Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, complete: true })
  })
})
