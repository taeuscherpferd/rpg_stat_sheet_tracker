import { IDBFactory } from 'fake-indexeddb'
import { AxiosHeaders, type AxiosAdapter } from 'axios'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, expect, it, vi } from 'vitest'
import { api, SESSION_KEY } from '@/api'
import { createAppStore, initialize } from '@/store'
import { AppLogic } from '@/components/App/App.logic'
import {
  calendarEntry,
  calendarSkills,
} from '@/components/HistoryCalendar/HistoryCalendar.fixtures'
import { HistoryEditDialog } from '@/components/Settings/HistoryEditDialog'

const originalAdapter = api.defaults.adapter
afterEach(() => {
  cleanup()
  api.defaults.adapter = originalAdapter
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('updates the history date without sending a streak flag', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  let entry = calendarEntry({
    date: AppLogic.today(),
    activityId: 'card',
    source: 'activity',
  })
  const saved: string[] = []
  const adapter: AxiosAdapter = async (config) => {
    if (config.method === 'put' && config.url === `/xp-entries/${entry.id}`) {
      const input = JSON.parse(config.data as string) as { date: string }
      expect(input).not.toHaveProperty('streak')
      saved.push(input.date)
      entry = { ...entry, date: input.date }
    }
    const data =
      config.url === '/auth/me'
        ? { id: 'editor-user', username: 'ranger', timezone: 'America/Denver' }
        : config.url === '/skills'
          ? [{ ...calendarSkills[0], streakCount: 0 }]
          : config.url === '/xp-entries'
            ? [entry]
            : config.url === '/settings'
              ? {
                  intervalMinutes: 25,
                  baseXp: 100,
                  normalPercentPerPip: 1,
                  naturalOneBonusPercent: 0,
                  naturalTwentyBonusPercent: 50,
                  maximumManualXp: 2000,
                }
              : []
    return {
      data,
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    }
  }
  api.defaults.adapter = adapter
  localStorage.setItem(SESSION_KEY, 'test-session')
  const store = createAppStore()
  await store.dispatch(initialize())
  const onClose = vi.fn()
  render(
    <Provider store={store}>
      <HistoryEditDialog entry={entry} onClose={onClose} />
    </Provider>,
  )
  fireEvent.change(screen.getByLabelText('Date'), {
    target: { value: '2025-05-01' },
  })
  fireEvent.click(screen.getByText('Save changes'))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(saved).toEqual(['2025-05-01'])
  expect(store.getState().app.entries[0]).toMatchObject({
    activityId: 'card',
    date: '2025-05-01',
  })
})
