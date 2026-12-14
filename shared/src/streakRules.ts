import type { XpEntryResponse, SkillResponse } from './contracts.js'
import { DateRules } from './dateRules.js'

export class StreakRules {
  static *positiveAwards(
    entries: readonly Pick<XpEntryResponse, 'date' | 'awards'>[],
  ) {
    for (const entry of entries) {
      for (const award of entry.awards) {
        if (award.amount > 0) yield { skillId: award.skillId, date: entry.date }
      }
    }
  }

  static awardDates(
    entries: readonly Pick<XpEntryResponse, 'date' | 'awards'>[],
    skillId?: string,
  ): Set<string> {
    const dates = new Set<string>()
    for (const day of this.positiveAwards(entries)) {
      if (!skillId || day.skillId === skillId) dates.add(day.date)
    }
    return dates
  }

  static withStreaks(
    skills: SkillResponse[],
    entries: XpEntryResponse[],
    today: string,
  ) {
    const streaks = this.bySkill(this.positiveAwards(entries), today)
    return skills.map((skill) => ({
      ...skill,
      ...(streaks.get(skill.id) ?? { streakCount: 0, bestStreak: 0 }),
    }))
  }

  static bySkill(
    days: Iterable<{ skillId: string; date: string }>,
    today: string,
  ) {
    const datesBySkill = new Map<string, Set<string>>()
    for (const { skillId, date } of days) {
      const dates = datesBySkill.get(skillId) ?? new Set<string>()
      dates.add(date)
      datesBySkill.set(skillId, dates)
    }
    const totals = new Map<
      string,
      { streakCount: number; bestStreak: number }
    >()
    for (const [id, dates] of datesBySkill) {
      const { current, best } = this.history(dates, today)
      totals.set(id, { streakCount: current, bestStreak: best })
    }
    return totals
  }

  static endingOn(
    dates: ReadonlySet<string>,
    date: string,
    previousCounts: Readonly<Record<string, number>> = {},
  ): number {
    let count = 0
    let currentDate = date
    while (dates.has(currentDate)) {
      const previousCount = previousCounts[currentDate]
      if (previousCount !== undefined) return count + previousCount
      count += 1
      currentDate = DateRules.shiftDay(currentDate, -1)
    }
    return count
  }

  static current(
    dates: ReadonlySet<string> | undefined,
    today: string,
    previousCounts?: Readonly<Record<string, number>>,
  ): number {
    if (!dates?.size) return 0
    const referenceDate = dates.has(today)
      ? today
      : DateRules.shiftDay(today, -1)
    return this.endingOn(dates, referenceDate, previousCounts)
  }

  static history(dates: ReadonlySet<string>, today: string) {
    const byDate: Record<string, number> = {}
    let best = 0
    for (const date of Array.from(dates).sort()) {
      if (date > today) break
      if (!Number.isFinite(Date.parse(date))) continue
      const count = this.endingOn(dates, date, byDate)
      byDate[date] = count
      best = Math.max(best, count)
    }
    return { current: this.current(dates, today, byDate), best, byDate }
  }
}
