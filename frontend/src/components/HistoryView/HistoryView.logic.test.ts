import { expect, it } from 'vitest'
import { calendarEntry } from '@/components/HistoryCalendar/HistoryCalendar.fixtures'
import { HistoryViewLogic } from '@/components/HistoryView/HistoryView.logic'

it('handles inclusive list bounds and pauses only date filters on the calendar', () => {
  const entries = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map(
    (date) => calendarEntry({ date }),
  )
  const range = {
    ...HistoryViewLogic.empty,
    from: entries[1].date,
    to: entries[2].date,
  }
  expect(HistoryViewLogic.active(range, false)).toBe(true)
  expect(HistoryViewLogic.active(range, true)).toBe(false)
  expect(HistoryViewLogic.filter(entries, range, '', false)).toEqual(
    entries.slice(1, 3),
  )
  expect(HistoryViewLogic.filter(entries, range, '', true)).toEqual(entries)
})

it('searches linked skill names, sources and origins and respects the locked skill', () => {
  const entry = calendarEntry({ source: 'focus', origin: 'Timer' })
  const linked = {
    ...entry,
    awards: [
      ...entry.awards,
      {
        ...entry.awards[0],
        skillId: 'music',
        skillName: 'Music',
        kind: 'linked' as const,
        amount: 20,
        percentage: 20,
      },
    ],
  }
  const filters = { ...HistoryViewLogic.empty, skillId: 'music' }
  expect(HistoryViewLogic.active(filters, true)).toBe(true)
  for (const query of ['music', '  TIMER ', 'Focused practice']) {
    expect(
      HistoryViewLogic.filter([entry, linked], filters, query, true),
    ).toEqual([linked])
  }
  expect(
    HistoryViewLogic.filter([entry, linked], filters, '', false, 'archery'),
  ).toEqual([entry, linked])
  expect(HistoryViewLogic.sourceLabel('manual', true)).toBe('Manual')
  expect(HistoryViewLogic.sourceLabel('automation')).toBe('automation')
})
