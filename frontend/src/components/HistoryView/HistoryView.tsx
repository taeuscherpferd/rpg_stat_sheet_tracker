import { useMemo, useState, type ComponentProps } from 'react'
import { CalendarDays, Funnel, List, Search } from 'lucide-react'
import type { SkillResponse } from '@rlrpg/shared/contracts'
import { HistoryList } from '@/components/Settings/HistoryList'
import { HistoryCalendar } from '@/components/HistoryCalendar/HistoryCalendar'
import { HistoryFilters } from '@/components/HistoryFilters/HistoryFilters'
import { HistoryViewLogic } from '@/components/HistoryView/HistoryView.logic'
import styles from './HistoryView.module.scss'

type HistoryViewProps = ComponentProps<typeof HistoryList> & {
  skills: SkillResponse[]
  timezone: string | undefined
}

export const HistoryView = ({
  skills,
  timezone,
  entries,
  skillId,
  ...actions
}: HistoryViewProps) => {
  const [calendar, setCalendar] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(HistoryViewLogic.empty)
  const [open, setOpen] = useState(false)
  const active = HistoryViewLogic.active(filters, calendar)
  const filtered = useMemo(
    () => HistoryViewLogic.filter(entries, filters, search, calendar, skillId),
    [entries, filters, search, calendar, skillId],
  )
  const props = {
    ...actions,
    entries: filtered,
    skillId: skillId || filters.skillId || undefined,
  }
  return (
    <div>
      {!selectedDate && (
        <div className={styles.toolbar} role="group" aria-label="History view">
          <label>
            <Search size={20} />
            <input
              type="search"
              value={search}
              placeholder="Search history..."
              aria-label="Search history"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className={styles.anchor}>
            <button
              type="button"
              className={active ? styles.active : ''}
              aria-label={
                active ? 'Filter history, filters active' : 'Filter history'
              }
              title={active ? 'Filters active' : 'Filter history'}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <Funnel size={20} />
            </button>
            {open && (
              <HistoryFilters
                calendar={calendar}
                skills={skillId ? undefined : skills}
                filters={filters}
                onClose={() => setOpen(false)}
                onApply={(next) => {
                  setFilters(next)
                  setOpen(false)
                }}
              />
            )}
          </div>
          <button
            type="button"
            className={styles.view}
            data-view={calendar ? 'Calendar view' : 'List view'}
            aria-label={calendar ? 'List' : 'Calendar'}
            onClick={() => {
              setOpen(false)
              setCalendar(!calendar)
            }}
          >
            {calendar ? <CalendarDays size={20} /> : <List size={20} />}
          </button>
        </div>
      )}
      {calendar ? (
        <HistoryCalendar
          {...props}
          skills={skills}
          timezone={timezone}
          streakEntries={entries}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />
      ) : (
        <HistoryList {...props} />
      )}
    </div>
  )
}
