import { Router } from 'express'
import {
  activityInputSchema,
  activityOrderSchema,
} from '@rlrpg/shared/contracts'
import { DateRules } from '@rlrpg/shared/dateRules'
import type { ActivityService } from './ActivityService.js'

export const activityRouter = (activities: ActivityService) => {
  const router = Router()
  router.get('/', (_request, response) => {
    response.json(activities.list(String(response.locals.userId)))
  })
  router.post('/:skillId', (request, response) => {
    response.status(201).json(
      activities.create(String(response.locals.userId), {
        ...activityInputSchema.parse(request.body),
        skillId: request.params.skillId,
      }),
    )
  })
  router.put('/:skillId/order', (request, response) => {
    activities.reorder(
      String(response.locals.userId),
      request.params.skillId,
      activityOrderSchema.parse(request.body).ids,
    )
    response.sendStatus(204)
  })
  router.put('/:skillId/:id', (request, response) => {
    response.json(
      activities.update(
        String(response.locals.userId),
        request.params.id,
        activityInputSchema.parse(request.body),
        request.params.skillId,
      ),
    )
  })
  router.delete('/:skillId/:id', (request, response) => {
    activities.remove(
      String(response.locals.userId),
      request.params.id,
      request.params.skillId,
    )
    response.sendStatus(204)
  })
  router.post('/:skillId/:id/log', (request, response) => {
    response
      .status(201)
      .json(
        activities.log(
          String(response.locals.userId),
          request.params.id,
          DateRules.today(String(response.locals.timezone)),
          { skillId: request.params.skillId },
        ),
      )
  })
  return router
}
