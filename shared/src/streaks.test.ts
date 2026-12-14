import { describe, expect, it, vi } from 'vitest'
import { DateRules } from './dateRules.js'
import { StreakRules } from './streakRules.js'

describe('DateRules', () => {
  it('uses the date in the supplied timezone at a fixed instant', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-12-01T00:30:00Z'))
      expect(DateRules.today('Europe/Zurich')).toBe('2026-12-01')
      expect(DateRules.today('America/Denver')).toBe('2026-11-30')
    } finally {
      vi.useRealTimers()
    }
  })

  it('shifts calendar dates across leap days, DST and years', () => {
    expect(DateRules.shiftDay('2024-03-01', -1)).toBe('2024-02-29')
    expect(DateRules.shiftDay('2026-03-08', 1)).toBe('2026-03-09')
    expect(DateRules.shiftDay('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('StreakRules', () => {
  const dates = new Set([
    '2026-12-01',
    '2026-11-29',
    '2026-11-28',
    '2026-11-20',
  ])

  it('counts backwards from the exact selected date', () => {
    expect(StreakRules.endingOn(dates, '2026-11-29')).toBe(2)
    expect(StreakRules.endingOn(dates, '2026-11-30')).toBe(0)
    expect(StreakRules.endingOn(dates, '2026-12-01')).toBe(1)
  })

  it('keeps yesterday active but ignores earlier and future days', () => {
    expect(StreakRules.current(dates, '2026-11-30')).toBe(2)
    expect(StreakRules.current(dates, '2026-11-29')).toBe(2)
    expect(StreakRules.current(dates, '2026-12-03')).toBe(0)
    expect(StreakRules.current(undefined, '2026-12-03')).toBe(0)
    expect(StreakRules.current(new Set(), '2026-12-03')).toBe(0)
  })

  it('shares the same ending count for every historical day and excludes future days', () => {
    expect(StreakRules.history(dates, '2026-11-30')).toEqual({
      current: 2,
      best: 2,
      byDate: { '2026-11-20': 1, '2026-11-28': 1, '2026-11-29': 2 },
    })
    expect(StreakRules.history(new Set(), '2026-11-30')).toEqual({
      current: 0,
      best: 0,
      byDate: {},
    })
  })

  it('deduplicates positive award dates and includes linked XP', () => {
    const dates = [
      { skillId: 'a', date: '2026-11-28' },
      { skillId: 'a', date: '2026-11-28' },
      { skillId: 'b', date: '2026-11-29' },
    ]
    expect(StreakRules.bySkill(dates, '2026-11-30')).toEqual(
      new Map([
        ['a', { streakCount: 0, bestStreak: 1 }],
        ['b', { streakCount: 1, bestStreak: 1 }],
      ]),
    )
    const entries = dates.map(({ skillId, date }) => ({
      date,
      awards: [
        {
          skillId,
          skillName: 'Example',
          kind: 'linked' as const,
          percentage: 20,
          amount: skillId === 'b' ? 0 : 10,
        },
      ],
    }))
    expect(StreakRules.awardDates(entries)).toEqual(new Set(['2026-11-28']))
    expect(StreakRules.awardDates(entries, 'b')).toEqual(new Set())
  })
})
