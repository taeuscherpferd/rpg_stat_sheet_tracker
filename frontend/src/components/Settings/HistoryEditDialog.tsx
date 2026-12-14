import { type FormEvent, useState } from 'react'
import type { XpEntryResponse } from '@rlrpg/shared/contracts'
import { DEFAULT_MAXIMUM_MANUAL_XP } from '@rlrpg/shared/progressionRules'
import { Modal } from '@/components/Modal/Modal'
import { WholeNumberInput } from '@/components/WholeNumberInput/WholeNumberInput'
import { useAppDispatch, useAppSelector } from '@/hooks'
import { editXp, refreshData } from '@/store'
import styles from './HistoryEditDialog.module.scss'

interface HistoryEditDialogProps {
  entry: XpEntryResponse
  onClose: () => void
}

export const HistoryEditDialog = ({
  entry,
  onClose,
}: HistoryEditDialogProps) => {
  const dispatch = useAppDispatch()
  const { settings, connection } = useAppSelector((state) => state.app)
  const offline = connection === 'offline'
  const [date, setDate] = useState(entry.date)
  const [xp, setXp] = useState(String(entry.xp))
  const [minutes, setMinutes] = useState(
    entry.minutes === null ? '' : String(entry.minutes),
  )
  const [activity, setActivity] = useState(entry.activity ?? '')
  const [notes, setNotes] = useState(entry.notes ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await dispatch(
        editXp({
          id: entry.id,
          date,
          xp: Number(xp),
          minutes: minutes === '' ? null : Number(minutes),
          activity: activity || null,
          notes: notes || null,
        }),
      ).unwrap()
      await dispatch(refreshData())
      onClose()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={`Edit entry · ${entry.skillName}`} onClose={onClose}>
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <div>
          <label>
            Date
            <input
              required
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label>
            XP
            <WholeNumberInput
              required
              min={1}
              max={settings?.maximumManualXp ?? DEFAULT_MAXIMUM_MANUAL_XP}
              value={xp}
              onValueChange={setXp}
            />
          </label>
        </div>
        <label>
          Minutes
          <input
            type="number"
            min={1}
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </label>
        <label>
          Activity
          <input
            maxLength={120}
            value={activity}
            onChange={(event) => setActivity(event.target.value)}
          />
        </label>
        <label>
          Notes
          <textarea
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className={styles.primary}
            disabled={offline || busy}
            type="submit"
          >
            Save changes
          </button>
        </footer>
      </form>
    </Modal>
  )
}
