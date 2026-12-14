import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { Provider } from 'react-redux'
import { IDBFactory } from 'fake-indexeddb'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActivityResponse, XpEntryResponse } from '@rlrpg/shared/contracts'
import { api, SESSION_KEY } from '@/api'
import { AppSnapshotStore } from '@/AppSnapshotStore'
import { createAppStore, initialize } from '@/store'
import { ActivitiesLogic } from '@/components/Activities/Activities.logic'
import {
  calendarEntry,
  calendarSkills,
} from '@/components/HistoryCalendar/HistoryCalendar.fixtures'
import { SkillSheet } from '@/components/SkillSheet/SkillSheet'

const originalAdapter = api.defaults.adapter
const today = '2026-12-31'
const skill = calendarSkills[0]
const card = { id: 'first', name: 'Daily study', xp: 25, skillId: skill.id }
const second = { ...card, id: 'second', name: 'Sketch' }
const base = '/skill-activities/' + skill.id
const completion = calendarEntry({
  activityId: card.id,
  activity: card.name,
  source: 'activity',
  date: today,
  xp: 25,
  awards: [{ ...calendarEntry().awards[0], amount: 25 }],
})
const openSheet = async () => {
  const store = createAppStore()
  await store.dispatch(initialize()).unwrap()
  const award = vi.fn()
  render(
    <Provider store={store}>
      <SkillSheet
        xpCelebration={null}
        onXpCelebrationComplete={vi.fn()}
        onXpAwarded={award}
      />
    </Provider>,
  )
  fireEvent.click(screen.getByRole('button', { name: /Archery ARC details/ }))
  expect(screen.getByRole('tab', { name: 'Activities' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  return award
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-01T02:00:00Z'))
  vi.stubGlobal('indexedDB', new IDBFactory())
  localStorage.setItem(SESSION_KEY, 'session')
})
afterEach(() => {
  api.defaults.adapter = originalAdapter
  localStorage.clear()
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('moves a card without mutating the original order and ignores invalid drops', () => {
  const cards = [card, second]
  expect(ActivitiesLogic.order(cards, card.id, 1)).toEqual([second.id, card.id])
  expect(ActivitiesLogic.order(cards, card.id, 0)).toBeNull()
  expect(ActivitiesLogic.order(cards, 'missing', 0)).toBeNull()
  expect(ActivitiesLogic.order(cards, card.id, -1)).toBeNull()
  expect(ActivitiesLogic.order(cards, card.id, 2)).toBeNull()
  expect(cards).toEqual([card, second])
})

it('counts by stable ID and recorded date, independent of titles, other days and manual entries', () => {
  expect(
    ActivitiesLogic.counts(
      [
        completion,
        { ...completion, activity: 'Old title' },
        { ...completion, date: '2027-01-01' },
        { ...completion, activityId: null },
      ],
      today,
    ),
  ).toEqual(new Map([[card.id, 2]]))
})

it('only awards from the XP button, refreshes existing totals and restores read-only cards offline', async () => {
  let cards: ActivityResponse[] = [card, second]
  const entries: XpEntryResponse[] = []
  const writes: string[] = []
  api.defaults.adapter = async (config) => {
    if (config.method !== 'get') writes.push(config.method + ' ' + config.url)
    if (config.url === base + '/first/log') entries.push(completion)
    if (config.url === base + '/order') {
      expect(JSON.parse(config.data as string)).toEqual({
        ids: ['second', 'first'],
      })
      cards = [second, card]
    }
    if (config.url === base + '/first') {
      expect(JSON.parse(config.data as string)).toEqual({
        name: 'Practice',
        xp: 50,
      })
      cards = [second, { ...card, name: 'Practice', xp: 50 }]
    }
    const totalXp = 100 + entries.length * 25
    const responses = {
      '/auth/me': {
        id: 'account',
        username: 'artist',
        timezone: 'America/Denver',
      },
      '/settings': { maximumManualXp: 2000 },
      '/skill-activities': cards,
      '/skills': [{ ...skill, totalXp, levelXp: totalXp, streakCount: 99 }],
      '/xp-entries': [...entries],
      [base + '/first/log']: completion,
    }
    const data = responses[config.url ?? ''] ?? []
    return {
      data,
      config,
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
    }
  }
  const award = await openSheet()
  expect(screen.getAllByText('0 today')).toHaveLength(2)
  fireEvent.click(screen.getByText(card.name))
  expect(screen.getByLabelText('Name')).toHaveValue(card.name)
  expect(writes).toEqual([])
  fireEvent.click(screen.getByText('Move later'))
  await waitFor(() => expect(screen.getByTitle('Edit Sketch')).toBeEnabled())
  expect(
    screen.getAllByTitle(/^Edit (Daily study|Sketch)$/)[0],
  ).toHaveTextContent('Sketch')
  const log = screen.getByRole('button', { name: '+25 XP for Daily study' })
  fireEvent.click(log)
  expect(log).toBeDisabled()
  await waitFor(() => expect(screen.getByText('1 today')).toBeVisible())
  expect(award).toHaveBeenCalledTimes(1)
  expect(screen.getByText('125 total XP')).toBeVisible()
  fireEvent.click(screen.getByText('1 today'))
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Practice' },
  })
  fireEvent.change(screen.getByLabelText('XP per completion'), {
    target: { value: '50' },
  })
  fireEvent.click(screen.getByText('Save'))
  await waitFor(() => expect(screen.getByTitle('Edit Practice')).toBeEnabled())
  expect(writes).toEqual([
    'put ' + base + '/order',
    'post ' + base + '/first/log',
    'put ' + base + '/first',
  ])
  const snapshot = await AppSnapshotStore.load()
  expect(snapshot?.activities).toEqual(cards)
  expect(snapshot?.entries).toEqual([completion])
  cleanup()
  api.defaults.adapter = async (config) => {
    throw new AxiosError('offline', AxiosError.ERR_NETWORK, config)
  }
  await openSheet()
  const modal = within(screen.getByRole('dialog'))
  expect(modal.getByText('1 today')).toBeVisible()
  expect(modal.getByRole('button', { name: '1 day streak' })).toBeVisible()
  expect(
    modal.getByRole('button', { name: '+50 XP for Practice' }),
  ).toBeDisabled()
  expect(modal.getByRole('button', { name: 'Add activity' })).toBeDisabled()
  expect(modal.getByTitle('Edit Practice')).toBeDisabled()
  vi.setSystemTime(new Date('2027-01-01T07:00:01Z'))
  fireEvent.focus(window)
  expect(modal.getAllByText('0 today')).toHaveLength(2)
  vi.setSystemTime(new Date('2027-01-02T07:00:01Z'))
  fireEvent.focus(window)
  fireEvent.click(modal.getByRole('button', { name: '0 day streak' }))
  expect(modal.getByRole('tooltip')).toHaveTextContent('Current:0Best:1')
})
