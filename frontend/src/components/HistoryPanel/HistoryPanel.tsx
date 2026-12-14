import { useState } from 'react'
import type { XpEntryResponse } from '@rlrpg/shared/contracts'
import { HistoryEditDialog } from '@/components/Settings/HistoryEditDialog'
import { HistoryView } from '@/components/HistoryView/HistoryView'
import { useAppDispatch, useAppSelector } from '@/hooks'
import { deleteXp, refreshData } from '@/store'

export const HistoryPanel = ({ skillId }: { skillId?: string }) => {
  const { entries, skills, user, connection } = useAppSelector(
    (state) => state.app,
  )
  const dispatch = useAppDispatch()
  const [editing, setEditing] = useState<XpEntryResponse | null>(null)
  const [error, setError] = useState('')
  const removeEntry = async (entry: XpEntryResponse) => {
    if (
      !window.confirm(
        entry.source === 'achievement'
          ? 'Undo this achievement and its XP reward?'
          : `Delete the ${entry.xp} XP entry for ${entry.skillName} and its linked awards?`,
      )
    )
      return
    setError('')
    try {
      await dispatch(deleteXp(entry.id)).unwrap()
      await dispatch(refreshData()).unwrap()
    } catch (error) {
      setError(error.message)
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <HistoryView
        entries={entries}
        skills={skills}
        timezone={user?.timezone}
        offline={connection === 'offline'}
        setEditing={setEditing}
        removeEntry={removeEntry}
        skillId={skillId}
      />
      {editing && (
        <HistoryEditDialog entry={editing} onClose={() => setEditing(null)} />
      )}
    </>
  )
}
