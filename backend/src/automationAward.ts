import type { XpEntryResponse } from '@rlrpg/shared/contracts'
import type { AppDatabase } from './database.js'
import { DomainError } from './DomainError.js'

interface AwardRequest {
  apiKeyId: string
  userId: string
  key?: string
  payloadHash: string
}

interface IdempotencyRow {
  payload_hash: string
  entry_id: string
}

export const automationAward = (
  database: AppDatabase,
  { apiKeyId, userId, key, payloadHash }: AwardRequest,
  create: () => XpEntryResponse,
) => {
  if (key === undefined) return { status: 201, entry: create() }
  if (!key.length || key.length > 200)
    throw new DomainError('Idempotency key must contain 1–200 characters')

  return database.transaction(() => {
    const existing = database.connection
      .prepare(
        `
        SELECT payload_hash, entry_id FROM idempotency_records
        WHERE api_key_id = ? AND idempotency_key = ?
      `,
      )
      .get(apiKeyId, key) as IdempotencyRow | undefined
    if (existing) {
      if (existing.payload_hash !== payloadHash)
        throw new DomainError(
          'Idempotency key was used with another payload',
          409,
          'IDEMPOTENCY_CONFLICT',
        )
      const entry = database
        .listEntries(userId)
        .find((item) => item.id === existing.entry_id)
      if (!entry)
        throw new DomainError('XP entry not found', 404, 'ENTRY_NOT_FOUND')
      return { status: 200, entry }
    }

    const entry = create()
    database.connection
      .prepare(
        `
        INSERT INTO idempotency_records (api_key_id, idempotency_key, payload_hash, entry_id)
        VALUES (?, ?, ?, ?)
      `,
      )
      .run(apiKeyId, key, payloadHash, entry.id)
    return { status: 201, entry }
  })
}
