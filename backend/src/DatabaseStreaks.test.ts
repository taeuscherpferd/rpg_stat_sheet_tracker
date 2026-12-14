import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  achievementInputSchema,
  skillInputSchema,
} from '@rlrpg/shared/contracts'
import { AppDatabase } from './database.js'
import { LedgerService } from './LedgerService.js'

const seedSkill = (database: AppDatabase): string => {
  database.connection
    .prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)')
    .run('user', 'ranger', 'unused', 'America/Denver', new Date().toISOString())
  database.connection
    .prepare('INSERT INTO focus_settings (user_id) VALUES (?)')
    .run('user')
  return new LedgerService(database).createSkill(
    'user',
    skillInputSchema.parse({ name: 'Archery', code: 'ARC' }),
  )
}

afterEach(() => vi.useRealTimers())

describe('Database streaks', () => {
  it('counts yesterday in the account timezone and ignores future XP', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T00:30:00Z'))
    const database = new AppDatabase(':memory:')
    try {
      const skillId = seedSkill(database)
      const ledger = new LedgerService(database)
      const input = { skillId, date: '2026-11-29', xp: 100 }
      const entry = ledger.createEntry('user', input, 'manual', null)
      ledger.createEntry('user', input, 'manual', null)
      ledger.createEntry(
        'user',
        { ...input, date: '2026-12-01' },
        'manual',
        null,
      )
      expect(database.listSkills('user')[0].streakCount).toBe(1)
      ledger.updateEntry('user', entry.id, { date: '2026-11-30', xp: 125 })
      expect(database.listSkills('user')[0]).toMatchObject({
        streakCount: 2,
        bestStreak: 2,
      })
    } finally {
      database.close()
    }
  })

  it('combines automation, focus and achievement XP and recomputes the run on undo', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
    const database = new AppDatabase(':memory:')
    try {
      const skillId = seedSkill(database)
      const ledger = new LedgerService(database)
      const settings = database.getSettings('user')
      ledger.createEntry(
        'user',
        { skillId, date: '2026-12-31', xp: 20 },
        'automation',
        'test',
      )
      ledger.createFocusEntry(
        'user',
        {
          skillId,
          date: '2027-01-01',
          focusedSeconds: settings.intervalMinutes * 60,
          rolls: [15],
          settings,
        },
        settings,
      )
      const id = ledger.saveAchievement(
        'user',
        skillId,
        achievementInputSchema.parse({ name: 'New year', xp: 10 }),
      )
      ledger.setAchievementObtained('user', id, true, '2027-01-02')
      expect(database.listSkills('user')[0]).toMatchObject({
        streakCount: 3,
        bestStreak: 3,
      })
      ledger.setAchievementObtained('user', id, false, '2027-01-02')
      expect(database.listSkills('user')[0]).toMatchObject({
        streakCount: 2,
        bestStreak: 2,
      })
    } finally {
      database.close()
    }
  })

  it.each([true, false])(
    'preserves old ledgers through repeated migrations (legacy flag %s)',
    (withFlag) => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-01T00:30:00Z'))
      const directory = mkdtempSync(join(tmpdir(), 'rlrpg-legacy-'))
      const filename = join(directory, 'test.db')
      try {
        const initial = new AppDatabase(filename)
        const id = seedSkill(initial)
        const entry = new LedgerService(initial).createEntry(
          'user',
          { skillId: id, date: '2026-11-29', xp: 100, activity: 'Practice' },
          'manual',
          null,
        )
        initial.connection.exec(`
        UPDATE skills SET xp_bar_color = '#abcdef';
        ALTER TABLE xp_entries DROP COLUMN activity_id;
        DROP TABLE skill_activities;
      `)
        if (withFlag)
          initial.connection.exec(`
        ALTER TABLE xp_entries ADD COLUMN streak INTEGER NOT NULL DEFAULT 0 CHECK(streak IN (0,1));
        CREATE TRIGGER xp_entries_streak_insert BEFORE INSERT ON xp_entries WHEN NEW.streak NOT IN (0,1) BEGIN SELECT RAISE(ABORT,'Invalid streak value'); END;
        CREATE TRIGGER xp_entries_streak_update BEFORE UPDATE OF streak ON xp_entries WHEN NEW.streak NOT IN (0,1) BEGIN SELECT RAISE(ABORT,'Invalid streak value'); END;
      `)
        initial.close()
        for (let pass = 0; pass < 2; pass++) {
          const reopened = new AppDatabase(filename)
          try {
            expect(reopened.listEntries('user')).toEqual([entry])
            expect(
              reopened.connection
                .prepare('SELECT xp_bar_color FROM skills')
                .get(),
            ).toMatchObject({ xp_bar_color: '#abcdef' })
            expect(reopened.listSkills('user')[0]).toMatchObject({
              totalXp: 100,
              bestStreak: 1,
            })
            expect(
              reopened.connection.prepare('PRAGMA foreign_key_check').all(),
            ).toEqual([])
            expect(
              reopened.connection
                .prepare('PRAGMA table_info(xp_entries)')
                .all()
                .map((column) => column.name),
            ).not.toContain('streak')
          } finally {
            reopened.close()
          }
        }
      } finally {
        rmSync(directory, { recursive: true, force: true })
      }
    },
  )
})
