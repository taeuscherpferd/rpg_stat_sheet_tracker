import type { XpEntryResponse } from '@rlrpg/shared/contracts'

export interface HistoryFiltersState {
  from: string
  to: string
  source: string
  skillId: string
}

export class HistoryViewLogic {
  static readonly empty: HistoryFiltersState = {
    from: '',
    to: '',
    source: '',
    skillId: '',
  }

  static sourceLabel(source: XpEntryResponse['source'], capitalize = false) {
    if (source === 'focus') return 'Focused Practice'
    return capitalize ? source[0].toUpperCase() + source.slice(1) : source
  }

  static active(filters: HistoryFiltersState, calendar: boolean) {
    return Boolean(
      filters.source ||
      filters.skillId ||
      (!calendar && (filters.from || filters.to)),
    )
  }

  static filter(
    entries: XpEntryResponse[],
    filters: HistoryFiltersState,
    search: string,
    calendar: boolean,
    skillId?: string,
  ) {
    const query = search.trim().toLocaleLowerCase()
    const skill = skillId || filters.skillId
    return entries.filter((entry) => {
      if (skill && !entry.awards.some((award) => award.skillId === skill))
        return false
      if (filters.source && filters.source !== entry.source) return false
      if (
        !calendar &&
        ((filters.from && entry.date < filters.from) ||
          (filters.to && entry.date > filters.to))
      )
        return false
      return (
        !query ||
        [
          entry.activity,
          entry.notes,
          entry.skillName,
          entry.origin,
          entry.date,
          this.sourceLabel(entry.source),
          entry.xp,
          ...entry.awards.map((award) => award.skillName),
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(query)
      )
    })
  }
}
