import { afterEach, beforeEach, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from './app.js'
import { AppDatabase } from './database.js'
import {
  createActivityAccount,
  automation,
  cardsPath,
  logPath,
} from '../test/activityTestSetup.js'

let database: AppDatabase
let app: ReturnType<typeof createApp>
beforeEach(() => {
  database = new AppDatabase(':memory:')
  app = createApp(database)
})
afterEach(() => database.close())

const input = { name: 'Study', xp: 25 }

it('lets a writer create, edit, log and remove reusable cards without changing past awards', async () => {
  const { auth, skillId, apiKey } = await createActivityAccount(app)
  const writer = await apiKey('writer')
  const create = (
    target: { skillCode: string } | { skillId: string },
    name: string,
  ) =>
    request(app)
      .post(cardsPath)
      .set(writer)
      .send({ ...target, name, xp: 25 })
      .expect(201)
  const first = await create({ skillCode: 'DRW' }, '  Study  ')
  const second = await create({ skillId }, 'Review')
  const id = first.body.id as string
  const route = cardsPath + '/' + id
  expect(first.body).toEqual({
    ...input,
    id: expect.stringMatching(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/),
    skillId,
  })
  await request(app)
    .get('/api/skill-activities')
    .set(auth)
    .expect(200, [first.body, second.body])
  await request(app).get('/api/xp-entries').set(auth).expect(200, [])
  const log = () => request(app).post(logPath(id)).set(writer).expect(201)
  const original = await log()
  expect(original.body).toMatchObject({
    activityId: id,
    activity: 'Study',
    xp: 25,
  })
  const edit = { name: 'Gesture drawing', xp: 50 }
  const updated = await request(app)
    .put(route)
    .set(writer)
    .send(edit)
    .expect(200, { ...edit, id, skillId })
  await request(app)
    .get(cardsPath)
    .set(writer)
    .expect(200, [updated.body, second.body])
  const next = await log()
  expect(next.body).toMatchObject({
    activityId: id,
    activity: edit.name,
    xp: edit.xp,
  })
  await request(app).delete(route).set(writer).expect(204)
  await request(app)
    .get('/api/skill-activities')
    .set(auth)
    .expect(200, [second.body])
  await request(app).put(route).set(writer).send(input).expect(404)
  await request(app).delete(route).set(writer).expect(404)
  await request(app).post(logPath(id)).set(writer).expect(404)
  const history = await request(app)
    .get(automation + '/xp-entries?source=activity')
    .set(writer)
    .expect(200)
  expect(history.body.total).toBe(2)
  expect(history.body.entries).toEqual(
    expect.arrayContaining([original.body, next.body]),
  )
  const skill = await request(app)
    .get(automation + '/skills/' + skillId)
    .set(writer)
    .expect(200)
  expect(skill.body).toMatchObject({
    totalXp: 75,
    streakCount: 1,
    bestStreak: 1,
  })
})

it('enforces writer access, account ownership, and archive restrictions for all three operations', async () => {
  const { auth, add, skillId, apiKey } = await createActivityAccount(app)
  const card = await add('Practice')
  const writer = await apiKey('writer')
  const reader = await apiKey('reader')
  const other = await createActivityAccount(app, 'other')
  const foreign = await other.apiKey('writer')
  const route = cardsPath + '/' + card
  const check = async (headers: { Authorization: string }, status: number) => {
    await request(app)
      .post(cardsPath)
      .set(headers)
      .send({ ...input, skillId })
      .expect(status)
    await request(app).put(route).set(headers).send(input).expect(status)
    await request(app).delete(route).set(headers).expect(status)
  }
  await check(auth, 401)
  await check(reader, 403)
  await check(foreign, 404)
  await request(app)
    .post(cardsPath)
    .set(foreign)
    .send({ ...input, skillCode: 'DRW' })
    .expect(201)
  await request(app)
    .get(cardsPath)
    .set(writer)
    .expect(200, [{ id: card, skillId, name: 'Practice', xp: 25 }])
  await request(app)
    .post('/api/skills/' + skillId + '/archive')
    .set(auth)
    .expect(204)
  await check(writer, 409)
  await request(app)
    .post(cardsPath)
    .set(writer)
    .send({ ...input, skillCode: 'DRW' })
    .expect(409)
  await request(app)
    .get('/api/skill-activities')
    .set(auth)
    .expect(200, [{ id: card, skillId, name: 'Practice', xp: 25 }])
})

it('validates skill selectors, edit fields, and the configured XP cap', async () => {
  const { auth, skillId, linked, apiKey, add } =
    await createActivityAccount(app)
  const writer = await apiKey('writer')
  const id = await add('Study')
  const create = () => request(app).post(cardsPath).set(writer)
  const update = () =>
    request(app)
      .put(cardsPath + '/' + id)
      .set(writer)
  await create().send(input).expect(400)
  await create()
    .send({ ...input, skillCode: 'DRW', skillId })
    .expect(400)
  await create()
    .send({ ...input, skillCode: 'BAD' })
    .expect(404)
  await create()
    .send({ ...input, skillCode: 'drw' })
    .expect(400)
  await update()
    .send({ ...input, skillId: linked })
    .expect(400)
  await update().send({ name: 'No XP' }).expect(400)
  const settings = await request(app).get('/api/settings').set(auth)
  await request(app)
    .put('/api/settings')
    .set(auth)
    .send({ ...settings.body, maximumManualXp: 30 })
    .expect(200)
  for (const invalid of [
    { name: ' ' },
    { name: 'x'.repeat(81) },
    { xp: 0 },
    { xp: 1.5 },
    { xp: 31 },
  ]) {
    await create()
      .send({ ...input, skillId, ...invalid })
      .expect(400)
    await update()
      .send({ ...input, ...invalid })
      .expect(400)
  }
  await request(app)
    .get(cardsPath)
    .set(writer)
    .expect(200, [{ id, skillId, ...input }])
})
