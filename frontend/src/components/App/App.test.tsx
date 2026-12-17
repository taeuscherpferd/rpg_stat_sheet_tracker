import { IDBFactory } from 'fake-indexeddb'
import { cleanup, render, screen } from '@testing-library/react'
import { AxiosError, type AxiosAdapter } from 'axios'
import type { UserResponse } from '@rlrpg/shared/contracts'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api, SESSION_KEY } from '@/api'
import { App } from '@/components/App/App'
import { createAppStore } from '@/store'

const user: UserResponse = {
  id: 'user-1',
  username: 'ranger',
  timezone: 'America/Denver',
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
it('keeps the header and offline banner pinned above the scrollable main', () => {
  const store = createAppStore({
    user,
    initialized: true,
    hasLoadedData: true,
    connection: 'offline',
  })
  const { container } = render(
    <Provider store={store}>
      <App />
    </Provider>,
  )

  const header = container.querySelector('header')
  const offlineBanner = screen.getByRole('status')
  const main = container.querySelector('main')
  expect(header).not.toBeNull()
  expect(main).not.toBeNull()
  expect(header?.parentElement).toBe(main?.parentElement)
  expect(Array.from(header?.parentElement?.children ?? [])).toEqual([
    header,
    offlineBanner,
    main,
  ])
})

it('keeps the error banner as a flex row sibling above main when a request fails offline', async () => {
  const originalAdapter = api.defaults.adapter
  const adapter: AxiosAdapter = async (config) => {
    throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
  }
  api.defaults.adapter = adapter
  localStorage.setItem(SESSION_KEY, 'session-token')

  const store = createAppStore({
    user,
    initialized: true,
    hasLoadedData: false,
    connection: 'online',
  })
  const { container } = render(
    <Provider store={store}>
      <App />
    </Provider>,
  )

  const errorBanner = await screen.findByRole('alert')
  const offlineBanner = screen.getByRole('status')
  const header = container.querySelector('header')
  const main = container.querySelector('main')
  expect(header).not.toBeNull()
  expect(main).not.toBeNull()
  expect(Array.from(header?.parentElement?.children ?? [])).toEqual([
    header,
    offlineBanner,
    errorBanner,
    main,
  ])

  api.defaults.adapter = originalAdapter
})
