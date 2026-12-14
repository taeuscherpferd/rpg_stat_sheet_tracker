import { useMemo, useState } from 'react'
import type {
  ActivityInput,
  ActivityResponse,
  XpEntryResponse,
} from '@rlrpg/shared/contracts'
import { api, apiErrorMessage } from '@/api'
import { useAppDispatch, useAppSelector } from '@/hooks'
import { refreshData } from '@/store'
import { ActivitiesLogic } from '@/components/Activities/Activities.logic'
import {
  XpCelebrationLogic,
  type XpAwardPresentation,
} from '@/components/XpCelebration/XpCelebration.logic'

export interface ActivitiesProps {
  skillId: string
  today: string
  onXpAwarded?: (presentation: XpAwardPresentation) => void
}

export const useActivities = ({
  skillId,
  today,
  onXpAwarded,
}: ActivitiesProps) => {
  const { entries, activities, connection, settings } = useAppSelector(
    (state) => state.app,
  )
  const dispatch = useAppDispatch()
  const [editing, setEditing] = useState<ActivityResponse | 'new' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cards = activities.filter((activity) => activity.skillId === skillId)
  const counts = useMemo(
    () => ActivitiesLogic.counts(entries, today),
    [entries, today],
  )
  const disabled = connection === 'offline' || busy
  const path = `/skill-activities/${skillId}`
  const run = async (action: () => Promise<XpEntryResponse | void>) => {
    if (disabled) return
    setBusy(true)
    setError('')
    try {
      const entry = await action()
      setEditing(null)
      const result = await dispatch(refreshData())
      if (refreshData.fulfilled.match(result)) {
        if (entry)
          onXpAwarded?.(
            XpCelebrationLogic.createPresentation(
              result.payload.skills,
              entry.awards,
            ),
          )
      } else
        setError(
          'Saved, but the ledger could not refresh. Reconnect before repeating this action.',
        )
    } catch (error) {
      setError(apiErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  const move = (id: string, index: number) => {
    const ids = ActivitiesLogic.order(cards, id, index)
    if (ids)
      void run(async () => {
        await api.put(`${path}/order`, { ids })
      })
  }
  const save = (input: ActivityInput) => {
    if (!editing) return
    void run(async () => {
      if (editing === 'new') await api.post(path, input)
      else await api.put(`${path}/${editing.id}`, input)
    })
  }
  const remove = () => {
    if (!editing || editing === 'new') return
    void run(async () => {
      await api.delete(`${path}/${editing.id}`)
    })
  }
  const log = (id: string) =>
    void run(
      async () => (await api.post<XpEntryResponse>(`${path}/${id}/log`)).data,
    )
  const open = (activity: ActivityResponse | 'new' | null) => {
    setError('')
    setEditing(activity)
  }
  return {
    editing,
    cards,
    counts,
    disabled,
    error,
    maxXp: settings?.maximumManualXp,
    move,
    save,
    remove,
    log,
    open,
  }
}
