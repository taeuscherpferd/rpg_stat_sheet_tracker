import { randomBytes } from 'node:crypto'
import type {
  ActivityCreateInput,
  ActivityInput,
  ActivityResponse,
} from '@rlrpg/shared/contracts'
import type { AppDatabase } from './database.js'
import { DomainError } from './DomainError.js'
import type { LedgerService } from './LedgerService.js'

const newUlid = () => {
  const bytes = randomBytes(16)
  bytes.writeUIntBE(Date.now(), 0, 6)
  let value = BigInt('0x' + bytes.toString('hex'))
  let id = ''
  for (let i = 0; i < 26; i++) {
    id = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.charAt(Number(value & 31n)) + id
    value >>= 5n
  }
  return id
}

export class ActivityService {
  constructor(
    private readonly database: AppDatabase,
    private readonly ledger: LedgerService,
  ) {}

  list(
    userId: string,
    {
      skillId,
      id,
      activeOnly = false,
    }: { skillId?: string; id?: string; activeOnly?: boolean } = {},
  ): ActivityResponse[] {
    const params = [userId]
    const filters = ['s.user_id = ?', 'a.removed_at IS NULL']
    if (activeOnly) filters.push('s.archived_at IS NULL')
    if (skillId !== undefined) {
      filters.push('s.id = ?')
      params.push(skillId)
    }
    if (id !== undefined) {
      filters.push('a.id = ?')
      params.push(id)
    }
    return this.database.connection
      .prepare(
        `
      SELECT a.id, a.skill_id AS skillId, a.name, a.xp
      FROM skill_activities a JOIN skills s ON s.id = a.skill_id
      WHERE ${filters.join(' AND ')}
      ORDER BY a.skill_id, a.position, a.id
    `,
      )
      .all(...params) as (ActivityResponse & Record<string, string | number>)[]
  }

  private find(userId: string, skillId: string | undefined, id: string) {
    const [activity] = this.list(userId, { skillId, id })
    if (!activity) throw new DomainError('Activity not found', 404)
    this.ledger.requireSkill(userId, activity.skillId, false)
    return activity
  }

  create(userId: string, input: ActivityCreateInput): ActivityResponse {
    const { id: skillId } = this.ledger.requireSkill(
      userId,
      'skillId' in input ? input.skillId : input,
      false,
    )
    const { name, xp } = input
    this.ledger.requireAllowedManualXp(userId, xp)
    const id = newUlid()
    this.database.connection
      .prepare(
        `
        INSERT INTO skill_activities (id, skill_id, name, xp, position)
        SELECT ?, ?, ?, ?, COALESCE(MAX(position), -1) + 1 FROM skill_activities WHERE skill_id = ?
      `,
      )
      .run(id, skillId, name, xp, skillId)
    return { id, skillId, name, xp }
  }

  update(
    userId: string,
    id: string,
    input: ActivityInput,
    skillId?: string,
  ): ActivityResponse {
    const activity = this.find(userId, skillId, id)
    this.ledger.requireAllowedManualXp(userId, input.xp)
    this.database.connection
      .prepare('UPDATE skill_activities SET name = ?, xp = ? WHERE id = ?')
      .run(input.name, input.xp, id)
    return { ...activity, ...input }
  }

  remove(userId: string, id: string, skillId?: string) {
    this.find(userId, skillId, id)
    this.database.connection
      .prepare('UPDATE skill_activities SET removed_at = ? WHERE id = ?')
      .run(new Date().toISOString(), id)
  }

  reorder(userId: string, skillId: string, ids: string[]) {
    this.database.transaction(() => {
      this.ledger.requireSkill(userId, skillId, false)
      const current = new Set(
        this.list(userId, { skillId }).map((item) => item.id),
      )
      if (ids.length !== current.size || !ids.every((id) => current.delete(id)))
        throw new DomainError(
          'Order must include each activity exactly once',
          409,
        )
      const update = this.database.connection.prepare(
        'UPDATE skill_activities SET position = ? WHERE id = ?',
      )
      ids.forEach((id, position) => update.run(position, id))
    })
  }

  log(
    userId: string,
    id: string,
    date: string,
    { skillId, origin }: { skillId?: string; origin?: string },
  ) {
    const activity = this.find(userId, skillId, id)
    return this.ledger.createEntry(
      userId,
      {
        skillId: activity.skillId,
        date,
        xp: activity.xp,
        activity: activity.name,
        activityId: activity.id,
      },
      origin === undefined ? 'manual' : 'automation',
      origin ?? null,
    )
  }
}
