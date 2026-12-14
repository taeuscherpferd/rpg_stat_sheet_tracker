import { StreakRules } from '@rlrpg/shared/streakRules'
import { DateRules } from '@rlrpg/shared/dateRules'
import type {
  AchievementResponse,
  ActivityResponse,
  FocusSettings,
  SkillResponse,
  UserResponse,
  XpEntryResponse,
} from '@rlrpg/shared/contracts'
import { DEFAULT_MAXIMUM_MANUAL_XP } from '@rlrpg/shared/progressionRules'

const databaseName = 'rlrpg-offline'
const databaseVersion = 1
const snapshotKey = 'current-user'
const storeName = 'snapshots'

export interface AppSnapshot {
  achievements?: AchievementResponse[]
  schemaVersion: 3
  activities: ActivityResponse[]
  savedAt: string
  user: UserResponse
  skills: SkillResponse[]
  entries: XpEntryResponse[]
  settings: FocusSettings
}

type StoredXpEntry = Omit<XpEntryResponse, 'activityId'> & {
  activityId?: string | null
  streak?: boolean
}
type StoredAppSnapshot = Omit<
  AppSnapshot,
  'schemaVersion' | 'activities' | 'entries' | 'settings'
> & {
  schemaVersion: 1 | 2 | 3
  activities?: ActivityResponse[]
  entries: StoredXpEntry[]
  settings: Omit<FocusSettings, 'maximumManualXp'> & {
    maximumManualXp?: number
  }
}

const requestResult = <Result>(request: IDBRequest<Result>): Promise<Result> =>
  new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () =>
      reject(request.error ?? new Error('IndexedDB request failed')),
    )
  })

const openDatabase = (factory: IDBFactory): Promise<IDBDatabase> => {
  const request = factory.open(databaseName, databaseVersion)
  request.addEventListener('upgradeneeded', () => {
    if (!request.result.objectStoreNames.contains(storeName)) {
      request.result.createObjectStore(storeName)
    }
  })
  return requestResult(request)
}

const transactionCompletion = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => resolve())
    transaction.addEventListener('error', () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed')),
    )
    transaction.addEventListener('abort', () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted')),
    )
  })

const transact = async <Result>(
  factory: IDBFactory,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<Result>,
): Promise<Result> => {
  const database = await openDatabase(factory)
  try {
    const transaction = database.transaction(storeName, mode)
    const result = requestResult(operation(transaction.objectStore(storeName)))
    const [value] = await Promise.all([
      result,
      transactionCompletion(transaction),
    ])
    return value
  } finally {
    database.close()
  }
}

export class AppSnapshotStore {
  static async load(
    factory: IDBFactory = indexedDB,
  ): Promise<AppSnapshot | null> {
    const snapshot = await transact(
      factory,
      'readonly',
      (store) =>
        store.get(snapshotKey) as IDBRequest<StoredAppSnapshot | undefined>,
    )
    if (snapshot === undefined) return null
    const entries = snapshot.entries.map((entry) => {
      const normalized = { ...entry, activityId: entry.activityId ?? null }
      delete normalized.streak
      return normalized
    })
    return {
      ...snapshot,
      entries,
      skills: StreakRules.withStreaks(
        snapshot.skills,
        entries,
        DateRules.today(snapshot.user.timezone),
      ),
      activities: snapshot.activities ?? [],
      schemaVersion: 3,
      settings: {
        ...snapshot.settings,
        maximumManualXp:
          snapshot.settings.maximumManualXp ?? DEFAULT_MAXIMUM_MANUAL_XP,
      },
    }
  }

  static async save(
    snapshot: AppSnapshot,
    factory: IDBFactory = indexedDB,
  ): Promise<void> {
    await transact(factory, 'readwrite', (store) =>
      store.put(snapshot, snapshotKey),
    )
  }

  static async clear(factory: IDBFactory = indexedDB): Promise<void> {
    await transact(factory, 'readwrite', (store) => store.delete(snapshotKey))
  }
}
