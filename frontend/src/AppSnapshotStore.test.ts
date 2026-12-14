import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import type { AppSnapshot } from '@/AppSnapshotStore'
import { AppSnapshotStore } from '@/AppSnapshotStore'
import { calendarEntry } from '@/components/HistoryCalendar/HistoryCalendar.fixtures'

const snapshot: AppSnapshot = {
  schemaVersion: 3,
  activities: [],
  savedAt: '2026-07-16T12:00:00.000Z',
  user: { id: 'user-1', username: 'ranger', timezone: 'America/Denver' },
  skills: [],
  entries: [],
  settings: {
    intervalMinutes: 25,
    baseXp: 10,
    normalPercentPerPip: 10,
    naturalOneBonusPercent: 50,
    naturalTwentyBonusPercent: 50,
    maximumManualXp: 2000,
  },
}

const saveStoredSnapshot = async (
  factory: IDBFactory,
  storedSnapshot: object,
): Promise<void> => {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open('rlrpg-offline', 1)
    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore('snapshots')
    })
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () => reject(request.error))
  })
  const transaction = database.transaction('snapshots', 'readwrite')
  transaction.objectStore('snapshots').put(storedSnapshot, 'current-user')
  await new Promise<void>((resolve) =>
    transaction.addEventListener('complete', () => resolve()),
  )
  database.close()
}

describe('AppSnapshotStore', () => {
  it('returns null before a snapshot has been saved', async () => {
    expect(await AppSnapshotStore.load(new IDBFactory())).toBeNull()
  })

  it('saves and replaces the current snapshot', async () => {
    const factory = new IDBFactory()
    await AppSnapshotStore.save(snapshot, factory)
    expect(await AppSnapshotStore.load(factory)).toEqual(snapshot)

    const replacement = { ...snapshot, savedAt: '2026-07-16T13:00:00.000Z' }
    await AppSnapshotStore.save(replacement, factory)
    expect(await AppSnapshotStore.load(factory)).toEqual(replacement)
  })

  it('clears the saved snapshot', async () => {
    const factory = new IDBFactory()
    await AppSnapshotStore.save(snapshot, factory)
    await AppSnapshotStore.clear(factory)
    expect(await AppSnapshotStore.load(factory)).toBeNull()
  })

  it('adds the default manual XP limit to version one snapshots', async () => {
    const factory = new IDBFactory()
    const legacySnapshot = {
      ...snapshot,
      schemaVersion: 1 as const,
      settings: {
        intervalMinutes: 25,
        baseXp: 10,
        normalPercentPerPip: 10,
        naturalOneBonusPercent: 50,
        naturalTwentyBonusPercent: 50,
      },
    }
    await saveStoredSnapshot(factory, legacySnapshot)

    expect(await AppSnapshotStore.load(factory)).toMatchObject({
      schemaVersion: 3,
      activities: [],
      settings: { maximumManualXp: 2000 },
    })
  })

  it.each([1, 2] as const)(
    'removes obsolete flags and fills missing activity IDs in version %s snapshots',
    async (schemaVersion) => {
      const factory = new IDBFactory()
      const { activityId, ...legacyEntry } = calendarEntry()
      expect(activityId).toBeNull()
      await saveStoredSnapshot(factory, {
        ...snapshot,
        schemaVersion,
        activities: undefined,
        entries: [legacyEntry, { ...legacyEntry, streak: true }],
      })
      expect(await AppSnapshotStore.load(factory)).toMatchObject({
        activities: [],
        schemaVersion: 3,
      })
      expect((await AppSnapshotStore.load(factory))?.entries).toEqual([
        calendarEntry(),
        calendarEntry(),
      ])
    },
  )
})
