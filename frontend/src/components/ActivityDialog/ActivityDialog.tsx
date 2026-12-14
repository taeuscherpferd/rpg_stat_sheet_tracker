import { useState } from 'react'
import type { ActivityInput, ActivityResponse } from '@rlrpg/shared/contracts'
import { Modal } from '@/components/Modal/Modal'
import { WholeNumberInput } from '@/components/WholeNumberInput/WholeNumberInput'
import styles from './ActivityDialog.module.scss'

interface ActivityDialogProps {
  activity: ActivityResponse | null
  cards: ActivityResponse[]
  maxXp?: number
  disabled: boolean
  error: string
  onSave: (input: ActivityInput) => void
  onRemove: () => void
  onMove: (id: string, target: number) => void
  onClose: () => void
}

export const ActivityDialog = ({
  activity,
  cards,
  maxXp,
  disabled,
  error,
  onSave,
  onRemove,
  onMove,
  onClose,
}: ActivityDialogProps) => {
  const [name, setName] = useState(activity?.name ?? '')
  const [xp, setXp] = useState(String(activity?.xp ?? ''))
  const position = cards.findIndex((card) => card.id === activity?.id)
  const changed = name !== activity?.name || Number(xp) !== activity?.xp
  return (
    <Modal
      title={activity ? 'Edit activity' : 'Add activity'}
      onClose={onClose}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault()
          if (!disabled && name.trim())
            onSave({ name: name.trim(), xp: Number(xp) })
        }}
      >
        <label>
          Name
          <input
            required
            autoFocus
            disabled={disabled}
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          XP per completion
          <WholeNumberInput
            required
            min={1}
            max={maxXp}
            value={xp}
            disabled={disabled}
            onValueChange={setXp}
          />
        </label>
        {activity && cards.length > 1 && (
          <fieldset disabled={disabled || changed}>
            <legend>
              Card position · {position + 1} of {cards.length}
            </legend>
            <button
              type="button"
              disabled={position <= 0}
              onClick={() => onMove(activity.id, position - 1)}
            >
              Move earlier
            </button>
            <button
              type="button"
              disabled={position >= cards.length - 1}
              onClick={() => onMove(activity.id, position + 1)}
            >
              Move later
            </button>
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {activity && (
            <button
              className={styles.remove}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (
                  window.confirm(
                    'Remove this activity? Logged XP will stay in history.',
                  )
                )
                  onRemove()
              }}
            >
              Remove
            </button>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className={styles.save}
            type="submit"
            disabled={disabled || !name.trim()}
          >
            Save
          </button>
        </footer>
      </form>
    </Modal>
  )
}
