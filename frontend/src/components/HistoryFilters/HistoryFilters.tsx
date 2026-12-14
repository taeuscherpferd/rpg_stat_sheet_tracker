import { useState, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { entrySources, type SkillResponse } from '@rlrpg/shared/contracts'
import {
  HistoryViewLogic,
  type HistoryFiltersState,
} from '@/components/HistoryView/HistoryView.logic'
import styles from './HistoryFilters.module.scss'

interface HistoryFiltersProps {
  skills?: SkillResponse[]
  calendar: boolean
  filters: HistoryFiltersState
  onApply: (filters: HistoryFiltersState) => void
  onClose: () => void
}

export const HistoryFilters = ({
  skills,
  calendar,
  filters,
  onApply,
  onClose,
}: HistoryFiltersProps) => {
  const [draft, setDraft] = useState(filters)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !form.current?.parentElement?.contains(event.target)
      )
        onClose()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [onClose])
  return (
    <form
      ref={form}
      role="dialog"
      aria-label="Filter history"
      className={styles.filters}
      onSubmit={(event) => {
        event.preventDefault()
        onApply(draft)
      }}
    >
      <div>
        <strong>Filter history</strong>
        <button type="button" aria-label="Close filters" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {skills && (
        <label>
          Skill
          <select
            value={draft.skillId}
            onChange={(event) =>
              setDraft({ ...draft, skillId: event.target.value })
            }
          >
            <option value="">All skills</option>
            {skills.map((skill) => (
              <option value={skill.id} key={skill.id}>
                {skill.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!calendar && (
        <>
          <label>
            From
            <input
              type="date"
              value={draft.from}
              max={draft.to}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value })
              }
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={draft.to}
              min={draft.from}
              onChange={(event) =>
                setDraft({ ...draft, to: event.target.value })
              }
            />
          </label>
        </>
      )}
      <label>
        Source
        <select
          value={draft.source}
          onChange={(event) =>
            setDraft({ ...draft, source: event.target.value })
          }
        >
          <option value="">All sources</option>
          {entrySources.map((source) => (
            <option key={source} value={source}>
              {HistoryViewLogic.sourceLabel(source, true)}
            </option>
          ))}
        </select>
      </label>
      <footer>
        <button
          type="button"
          onClick={() =>
            onApply(
              calendar
                ? {
                    ...HistoryViewLogic.empty,
                    from: filters.from,
                    to: filters.to,
                  }
                : HistoryViewLogic.empty,
            )
          }
        >
          Clear
        </button>
        <button type="submit">Apply filters</button>
      </footer>
    </form>
  )
}
