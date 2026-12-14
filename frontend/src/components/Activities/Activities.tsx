import { Pencil, Plus } from 'lucide-react'
import { ActivityDialog } from '@/components/ActivityDialog/ActivityDialog'
import {
  useActivities,
  type ActivitiesProps,
} from '@/components/Activities/hooks/useActivities'
import styles from './Activities.module.scss'

export const Activities = (props: ActivitiesProps) => {
  const {
    editing,
    cards,
    counts,
    disabled,
    error,
    maxXp,
    move,
    save,
    remove,
    log,
    open,
  } = useActivities(props)
  return (
    <>
      {error && !editing && <p role="alert">{error}</p>}
      <div className={styles.grid}>
        {cards.map((card, index) => (
          <article
            className={styles.card}
            key={card.id}
            draggable={!disabled}
            onDragStart={(event) =>
              event.dataTransfer.setData('application/x-activity-id', card.id)
            }
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              move(
                event.dataTransfer.getData('application/x-activity-id'),
                index,
              )
            }}
          >
            <button
              className={styles.edit}
              type="button"
              disabled={disabled}
              onClick={() => open(card)}
              title={`Edit ${card.name}`}
            >
              <span>{counts.get(card.id) ?? 0} today</span>
              <Pencil size={34} strokeWidth={1.5} />
              <strong>{card.name}</strong>
            </button>
            <button
              className={styles.log}
              type="button"
              aria-label={`+${card.xp} XP for ${card.name}`}
              disabled={disabled}
              onClick={() => log(card.id)}
            >
              +{card.xp.toLocaleString()} XP
            </button>
          </article>
        ))}
        <button
          type="button"
          className={styles.add}
          disabled={disabled}
          aria-label="Add activity"
          onClick={() => open('new')}
        >
          <Plus />
        </button>
      </div>
      {editing && (
        <ActivityDialog
          activity={editing === 'new' ? null : editing}
          cards={cards}
          disabled={disabled}
          maxXp={maxXp}
          error={error}
          onClose={() => open(null)}
          onSave={save}
          onRemove={remove}
          onMove={move}
        />
      )}
    </>
  )
}
