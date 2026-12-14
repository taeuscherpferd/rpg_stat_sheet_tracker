import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  cleanup,
} from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, expect, it, vi } from 'vitest'
import { AxiosHeaders, type AxiosAdapter } from 'axios'
import type {
  AchievementResponse,
  SkillResponse,
} from '@rlrpg/shared/contracts'
import { api, SESSION_KEY } from '@/api'
import { createAppStore, initialize } from '@/store'
import { SkillDetails } from '@/components/SkillDetails/SkillDetails'
import { AppLogic } from '@/components/App/App.logic'
import { calendarEntry } from '@/components/HistoryCalendar/HistoryCalendar.fixtures'
import { IDBFactory } from 'fake-indexeddb'
import { SkillCard } from '@/components/SkillCard/SkillCard'

const skill: SkillResponse = {
  id: 'skill-1',
  name: 'Archery',
  code: 'ARC',
  emoji: '🏹',
  tags: [],
  headerColor: '#334b3f',
  archived: false,
  totalXp: 100,
  level: 1,
  levelXp: 100,
  nextLevelXp: 300,
  links: [],
}
const originalAdapter = api.defaults.adapter
afterEach(() => {
  api.defaults.adapter = originalAdapter
  localStorage.clear()
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('opens details from the tile and XP from its separate plus button', () => {
  const clicked: string[] = []
  render(
    <SkillCard
      skill={skill}
      onDetails={() => clicked.push('details')}
      onLogXp={() => clicked.push('xp')}
      onEdit={() => clicked.push('edit')}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: /Archery.*ARC/ }))
  fireEvent.click(screen.getByTitle('Add XP to Archery'))
  fireEvent.click(screen.getByTitle('Edit skill'))
  expect(clicked).toEqual(['details', 'xp', 'edit'])
})

it('pairs the code and streak with a stacked level on the tile and in details', () => {
  const art = {
    ...skill,
    name: '2D Art',
    code: '2DA',
    emoji: '',
    level: 12,
    streakCount: 1,
    bestStreak: 5,
  }
  const onDetails = vi.fn()
  render(
    <Provider store={createAppStore()}>
      <SkillCard skill={art} onDetails={onDetails} />
      <SkillDetails skill={art} onClose={vi.fn()} />
    </Provider>,
  )
  expect(
    screen.getByRole('heading', { name: art.name, level: 2 }),
  ).toBeVisible()
  for (const role of ['article', 'dialog']) {
    const view = within(screen.getByRole(role))
    expect(view.getByText('2')).toBeVisible()
    expect(view.getByText('Level')).toHaveTextContent('Level 12')
    const streak = view.getByRole('button', { name: '1 day streak' })
    expect(view.getByText('2DA').parentElement).toContainElement(streak)
    fireEvent.click(streak)
    expect(view.getByRole('tooltip')).toHaveTextContent('Current:1Best:5')
    fireEvent.keyDown(streak, { key: 'Escape' })
  }
  expect(onDetails).not.toHaveBeenCalled()
})

it('shows unearned achievements and obtains one through its details', async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  let achievement: AchievementResponse = {
    id: 'achievement-1',
    skillId: skill.id,
    name: 'Bullseye',
    icon: '🎯',
    description: 'Hit the center',
    xp: 0,
    bonusAward: 'New arrows',
    earnedEntryId: null,
    obtainedAt: null,
  }
  const adapter: AxiosAdapter = async (config) => {
    if (
      config.method === 'put' &&
      config.url === '/skills/skill-1/achievements/achievement-1'
    ) {
      const input = JSON.parse(config.data as string) as { xp: number }
      expect(typeof input.xp).toBe('number')
      achievement = { ...achievement, xp: input.xp }
    }
    if (config.url === '/achievements/achievement-1/obtained') {
      expect(JSON.parse(config.data as string)).toEqual({ obtained: true })
      achievement = {
        ...achievement,
        earnedEntryId: 'entry-1',
        obtainedAt: '2026-10-06',
      }
    }
    const data =
      config.url === '/auth/me'
        ? { id: 'user-1', username: 'ranger', timezone: 'America/Denver' }
        : config.url === '/skills'
          ? [skill]
          : config.url === '/achievements'
            ? [achievement]
            : config.url === '/settings'
              ? { maximumManualXp: 2000 }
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
  render(
    <Provider store={store}>
      <SkillDetails skill={skill} onClose={() => {}} />
    </Provider>,
  )
  fireEvent.click(screen.getByRole('tab', { name: 'Achievements' }))
  fireEvent.click(screen.getByTitle('Bullseye · Not obtained'))
  expect(screen.getByLabelText('Name')).toHaveValue('Bullseye')
  expect(screen.getByLabelText('Bonus award')).toHaveValue('New arrows')
  const xpInput = screen.getByLabelText('XP reward')
  expect(xpInput).toHaveValue(0)
  fireEvent.change(xpInput, { target: { value: '' } })
  expect(xpInput).toHaveValue(null)
  expect(xpInput).toBeInvalid()
  fireEvent.change(xpInput, { target: { value: '75' } })
  expect(xpInput).toHaveValue(75)
  expect(xpInput).toBeValid()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(screen.getByTitle('Bullseye · Not obtained')).toBeInTheDocument(),
  )
  fireEvent.click(screen.getByTitle('Bullseye · Not obtained'))
  expect(screen.getByLabelText('XP reward')).toHaveValue(75)
  fireEvent.click(
    screen.getByRole('button', { name: 'Mark obtained (+75 XP)' }),
  )
  await waitFor(() =>
    expect(screen.getByTitle('Bullseye · Obtained')).toBeInTheDocument(),
  )
  fireEvent.click(screen.getByTitle('Bullseye · Obtained'))
  expect(
    screen.getByRole('button', { name: 'Undo achievement and XP' }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText('XP reward')).toBeDisabled()
})

it('shows the same current streak on the card and skill calendar across account and browser dates', async () => {
  vi.stubEnv('TZ', 'Europe/Zurich')
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-01T00:30:00Z'))
  vi.stubGlobal('indexedDB', new IDBFactory())
  expect(AppLogic.today()).toBe('2026-12-01')
  expect(AppLogic.today('America/Denver')).toBe('2026-11-30')

  const markedSkill = { ...skill, streakCount: 1 }
  const entry = calendarEntry({
    skillId: skill.id,
    date: '2026-11-29',

    awards: [
      {
        skillId: skill.id,
        skillName: skill.name,
        amount: 100,
        kind: 'direct',
        percentage: null,
      },
    ],
  })
  const adapter: AxiosAdapter = async (config) => ({
    data:
      config.url === '/auth/me'
        ? { id: 'user-1', username: 'ranger', timezone: 'America/Denver' }
        : config.url === '/skills'
          ? [markedSkill]
          : config.url === '/xp-entries'
            ? [entry]
            : [],
    status: 200,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config,
  })
  api.defaults.adapter = adapter
  localStorage.setItem(SESSION_KEY, 'test-session')
  const store = createAppStore()
  await store.dispatch(initialize()).unwrap()
  const loadedSkill = store.getState().app.skills[0]
  const { rerender } = render(
    <Provider store={store}>
      <SkillCard skill={loadedSkill} />
      <SkillDetails skill={loadedSkill} onClose={() => {}} />
    </Provider>,
  )
  expect(
    within(screen.getByRole('article')).getByRole('button', {
      name: '1 day streak',
    }),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('tab', { name: 'History' }))
  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  const badge = within(screen.getByRole('dialog')).getByRole('button', {
    name: '1 day streak',
  })
  fireEvent.click(badge)
  expect(screen.getByRole('tooltip')).toHaveTextContent('Current:1Best:1')
  expect(
    screen.getByRole('button', { name: /November 29, 2026:.*streak day 1/ }),
  ).toBeVisible()
  expect(
    screen.getByRole('heading', { name: 'November 2026' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: /Monday, November 30, 2026/ }),
  ).toHaveAttribute('aria-current', 'date')
  rerender(
    <SkillCard skill={{ ...loadedSkill, streakCount: 0, bestStreak: 7 }} />,
  )
  expect(
    screen.queryByRole('button', { name: '0 day streak' }),
  ).toBeNull()
})

it('hides the fire icon and count at zero or negative and shows it at one', () => {
  const values = [-1, 0, 1]
  for (const streakCount of values) {
    const { unmount } = render(
      <Provider store={createAppStore()}>
        <SkillCard
          skill={{ ...skill, streakCount, bestStreak: 7 }}
        />
        <SkillDetails
          skill={{ ...skill, streakCount, bestStreak: 7 }}
          onClose={() => {}}
        />
      </Provider>,
    )
    const badges = screen.queryAllByRole('button', {
      name: `${streakCount} day streak`,
    })
    expect(badges).toHaveLength(streakCount > 0 ? 2 : 0)
    if (streakCount > 0) expect(badges[0]).toBeVisible()
    unmount()
  }
})
