import type { ActivityResponse, XpEntryResponse } from '@rlrpg/shared/contracts'

export class ActivitiesLogic {
  static counts(entries: XpEntryResponse[], today: string) {
    const totals = new Map<string, number>()
    for (const { date, activityId } of entries) {
      if (activityId && date === today)
        totals.set(activityId, (totals.get(activityId) ?? 0) + 1)
    }
    return totals
  }

  static order(activities: ActivityResponse[], id: string, target: number) {
    const ids = activities.map((activity) => activity.id)
    const index = ids.indexOf(id)
    if (index < 0 || index === target || target < 0 || target >= ids.length)
      return null
    ids.splice(index, 1)
    ids.splice(target, 0, id)
    return ids
  }
}
