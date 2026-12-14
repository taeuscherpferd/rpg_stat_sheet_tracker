import { HistoryViewLogic } from '@/components/HistoryView/HistoryView.logic'
import type { XpEntryResponse } from '@rlrpg/shared/contracts'
import { Pencil, Trash2 } from 'lucide-react'
import { HistoryCalendarLogic } from '@/components/HistoryCalendar/HistoryCalendar.logic'
import styles from './HistoryList.module.scss'

export const HistoryList = ({
  entries,
  offline,
  setEditing,
  removeEntry,
  skillId,
  expandedDetails = false,
}: {
  entries: XpEntryResponse[]
  offline: boolean
  setEditing: (entry: XpEntryResponse) => void
  removeEntry: (entry: XpEntryResponse) => Promise<void>
  skillId?: string
  expandedDetails?: boolean
}) => (
  <div className={styles.history}>
    {entries.length === 0 && <p>No entries match these filters.</p>}
    {entries.map((entry) => (
      <article key={entry.id}>
        <strong className={styles.heading}>
          {!skillId && <span>{entry.skillName} · </span>}
          {entry.date} · {HistoryViewLogic.sourceLabel(entry.source)}
        </strong>
        <div className={styles.entryXp}>
          +{HistoryCalendarLogic.entryXp(entry, skillId).toLocaleString()} XP
        </div>
        <div className={styles.entryActions}>
          {entry.source !== 'focus' && entry.source !== 'achievement' && (
            <button
              title="Edit entry"
              type="button"
              disabled={offline}
              onClick={() => setEditing(entry)}
            >
              <Pencil size={16} />
            </button>
          )}
          <button
            title={
              entry.source === 'achievement'
                ? 'Undo achievement'
                : 'Delete entry'
            }
            type="button"
            disabled={offline}
            onClick={() => void removeEntry(entry)}
          >
            <Trash2 size={16} />
          </button>
        </div>
        <details open={expandedDetails || undefined}>
          <summary>Details</summary>
          <p>
            {entry.skillName} · +{entry.xp.toLocaleString()} XP
            {entry.minutes !== null && ` · ${entry.minutes} min`}
          </p>
          {entry.origin && <p>Via {entry.origin}</p>}
          {entry.activity && <p>{entry.activity}</p>}
          {entry.notes !== null && <p>{entry.notes}</p>}
          {entry.awards
            .filter((award) => award.kind === 'linked')
            .map((award) => (
              <p key={award.skillId}>
                Shared {award.amount} XP with {award.skillName} (
                {award.percentage}%)
              </p>
            ))}
          {entry.rolls.length > 0 && <p>Rolls: {entry.rolls.join(', ')}</p>}
        </details>
      </article>
    ))}
  </div>
)
