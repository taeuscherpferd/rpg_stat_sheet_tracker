import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import type { XpEntryResponse } from '@rlrpg/shared/contracts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppLogic } from '@/components/App/App.logic'
import { HistoryCalendarLogic } from '@/components/HistoryCalendar/HistoryCalendar.logic'
import { HistoryView } from '@/components/HistoryView/HistoryView'
import {
  calendarEntry,
  calendarSkills,
} from '@/components/HistoryCalendar/HistoryCalendar.fixtures'

const first = calendarEntry()
const second = calendarEntry({
  id: 'entry-2',
  skillId: 'music',
  skillName: 'Music',
  xp: 25,
  minutes: null,
  notes: null,
  activity: 'Scales',
  awards: [
    {
      skillId: 'music',
      skillName: 'Music',
      amount: 25,
      kind: 'direct',
      percentage: null,
    },
  ],
})
const nextDay = calendarEntry({
  id: 'entry-3',
  date: '2026-11-24',
  xp: 50,
  source: 'focus',
})
const edit = vi.fn<(entry: XpEntryResponse) => void>()
const remove = vi
  .fn<(entry: XpEntryResponse) => Promise<void>>()
  .mockResolvedValue(undefined)
const props = {
  entries: [first, second, nextDay],
  skills: calendarSkills,
  timezone: 'America/Denver',
  offline: false,
  setEditing: edit,
  removeEntry: remove,
}

beforeEach(() => {
  vi.spyOn(AppLogic, 'today').mockReturnValue('2026-11-23')
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

it('switches views, shows skill emoji chips, and opens full day details with working entry actions', () => {
  render(<HistoryView {...props} />)
  expect(screen.getByRole('searchbox')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  const day = screen.getByRole('button', {
    name: /Monday, November 23, 2026: 2 entries, 125 XP/,
  })
  expect(within(day).getByText('Archery')).toBeInTheDocument()
  expect(within(day).getByText('🏹')).toBeInTheDocument()
  expect(within(day).getByText('Music')).toBeInTheDocument()
  expect(within(day).getByText('🎵')).toBeInTheDocument()
  fireEvent.click(day)
  expect(
    screen.getByRole('heading', { name: 'Monday, November 23, 2026' }),
  ).toHaveFocus()
  expect(
    screen.queryByRole('group', { name: 'November 2026 calendar' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: '1 day streak' })).toBeVisible()
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(screen.queryByRole('group', { name: 'History view' })).toBeNull()
  expect(screen.getByText('A good session')).toBeVisible()
  expect(screen.getByText('A good session').closest('details')).toHaveAttribute(
    'open',
  )
  fireEvent.click(screen.getAllByTitle('Edit entry')[0])
  expect(edit).toHaveBeenCalledWith(first)
  fireEvent.click(screen.getAllByTitle('Delete entry')[0])
  expect(remove).toHaveBeenCalledWith(first)
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }))
  expect(
    screen.getByRole('heading', { name: 'Tuesday, November 24, 2026' }),
  ).toBeInTheDocument()
  expect(screen.queryByTitle('Edit entry')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }))
  expect(
    screen.getByRole('heading', { name: 'Monday, November 23, 2026' }),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to calendar' }))
  expect(
    screen.getByRole('group', { name: 'November 2026 calendar' }),
  ).toBeInTheDocument()
  fireEvent.click(
    screen.getByRole('button', { name: /Wednesday, November 25, 2026:/ }),
  )
  expect(screen.getByText('No entries for this day.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to calendar' }))
  fireEvent.click(screen.getByRole('button', { name: 'List' }))
  expect(screen.getAllByRole('article')).toHaveLength(3)
})

it('keeps filters and linked-skill XP consistent, including changes while the day view is open', () => {
  const linked = calendarEntry({
    awards: [
      ...first.awards,
      {
        skillId: 'music',
        skillName: 'Music',
        amount: 25,
        kind: 'linked',
        percentage: 25,
      },
    ],
  })
  const { rerender } = render(
    <HistoryView {...props} entries={[linked]} skillId="music" />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  const day = screen.getByRole('button', {
    name: /Monday, November 23, 2026: 1 entry, 25 XP/,
  })
  expect(within(day).queryByText('Archery')).not.toBeInTheDocument()
  fireEvent.click(day)
  expect(screen.getByText('+25 XP')).toBeInTheDocument()
  rerender(<HistoryView {...props} entries={[]} skillId="music" />)
  expect(screen.getByText('No entries for this day.')).toBeInTheDocument()
})

it('navigates months and leap days, returns to today, and keeps offline edit actions disabled', () => {
  render(<HistoryView {...props} offline />)
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  expect(
    screen.getByRole('heading', { name: 'October 2026' }),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  expect(
    screen.getByRole('heading', { name: 'November 2026' }),
  ).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Jump to month'), {
    target: { value: '2024-02' },
  })
  fireEvent.click(
    screen.getByRole('button', { name: /Thursday, February 29, 2024:/ }),
  )
  expect(
    screen.getByRole('heading', { name: 'Thursday, February 29, 2024' }),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back to calendar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Today' }))
  fireEvent.click(
    screen.getByRole('button', { name: /Monday, November 23, 2026:/ }),
  )
  expect(screen.getAllByTitle('Edit entry')[0]).toBeDisabled()
  expect(screen.getAllByTitle('Delete entry')[0]).toBeDisabled()
})

it('keeps busy calendar cells compact and shows every skill in the full day view', () => {
  const painting = {
    ...calendarSkills[0],
    id: 'painting',
    name: 'Painting',
    emoji: '🎨',
  }
  const third = calendarEntry({
    id: 'entry-painting',
    skillId: 'painting',
    skillName: 'Painting',
    awards: [],
  })
  render(
    <HistoryView
      {...props}
      entries={[first, second, third]}
      skills={[...calendarSkills, painting]}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  const day = screen.getByRole('button', {
    name: /Monday, November 23, 2026: 3 entries, 225 XP/,
  })
  expect(within(day).getByText('+1 more')).toBeInTheDocument()
  fireEvent.click(day)
  expect(screen.getByText('Painting', { selector: 'span' })).toBeVisible()
  expect(screen.getByText('🎨')).toBeVisible()
})

it('filters list and calendar without changing the underlying XP days', () => {
  const entries = ['2026-11-21', '2026-11-22', '2026-11-23'].map(
    (date, index) =>
      calendarEntry({
        id: date,
        date,
        source: index === 2 ? 'activity' : 'manual',
        notes: index === 2 ? 'Sketch' : 'Piano',
      }),
  )
  render(<HistoryView {...props} entries={entries} />)
  const search = screen.getByRole('searchbox')
  fireEvent.change(search, { target: { value: 'sKeTCH' } })
  expect(screen.getAllByRole('article')).toHaveLength(1)
  fireEvent.change(search, { target: { value: '' } })
  const toggle = screen.getByRole('button', { name: 'Filter history' })
  fireEvent.click(screen.getByRole('button', { name: /Filter history/ }))
  fireEvent.change(screen.getByLabelText('Source'), {
    target: { value: 'activity' },
  })
  fireEvent.change(screen.getByLabelText('To'), {
    target: { value: '2026-11-22' },
  })
  expect(screen.getAllByRole('article')).toHaveLength(3)
  fireEvent.click(screen.getByText('Apply filters'))
  expect(screen.queryByRole('article')).toBeNull()
  expect(toggle).toHaveAccessibleName(/filters active/)
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  fireEvent.click(screen.getByRole('button', { name: /Filter history/ }))
  expect(screen.queryByLabelText('To')).toBeNull()
  fireEvent.click(screen.getByLabelText('Close filters'))
  expect(
    screen.getByRole('button', { name: /November 22, 2026: 0 entries/ }),
  ).toBeVisible()
  const day = screen.getByRole('button', {
    name: /November 23, 2026: 1 entry.*streak day 3/,
  })
  fireEvent.click(day)
  expect(screen.getByRole('img', { name: '3 day streak' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Back to calendar' }))
  fireEvent.click(screen.getByRole('button', { name: 'List' }))
  expect(screen.queryByRole('article')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Filter history/ }))
  fireEvent.click(screen.getByText('Clear'))
  expect(screen.getAllByRole('article')).toHaveLength(3)
})

it('returns to the month of the day reached across a year boundary in either direction', () => {
  render(<HistoryView {...props} />)
  const click = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }))
  click('Calendar')
  click('Next month')
  click(/December 31, 2026:/)
  click('Next day')
  expect(
    screen.getByRole('heading', { name: 'Friday, January 1, 2027' }),
  ).toBeVisible()
  click('Back to calendar')
  expect(screen.getByRole('heading', { name: 'January 2027' })).toBeVisible()
  click(/January 1, 2027:/)
  click('Previous day')
  click('Back to calendar')
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeVisible()
})

it('reuses history summaries and streaks when only the displayed month changes', () => {
  const summarize = vi.spyOn(HistoryCalendarLogic, 'summarize')
  const streaks = vi.spyOn(HistoryCalendarLogic, 'streaks')
  const { rerender } = render(<HistoryView {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  expect(summarize).toHaveBeenCalledTimes(1)
  expect(streaks).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  fireEvent.click(screen.getByRole('button', { name: 'Today' }))
  expect(summarize).toHaveBeenCalledTimes(1)
  expect(streaks).toHaveBeenCalledTimes(1)
  rerender(<HistoryView {...props} entries={[first]} />)
  expect(summarize).toHaveBeenCalledTimes(2)
  expect(streaks).toHaveBeenCalledTimes(2)
})
