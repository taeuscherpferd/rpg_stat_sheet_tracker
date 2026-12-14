import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import request from 'supertest'
import {
  createActivityAccount,
  automation,
  cardsPath,
  logPath,
} from '../test/activityTestSetup.js'
import { createApp } from './app.js'
import { AppDatabase } from './database.js'

let database: AppDatabase
let app: ReturnType<typeof createApp>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-01T02:00:00Z'))
  database = new AppDatabase(':memory:')
  app = createApp(database)
})
afterEach(() => {
  database.close()
  vi.useRealTimers()
})

const setup = (username?: string) => createActivityAccount(app, username)

it('logs repeated completions in account time, snapshots rewards and retains editable history after removal', async () => {
  const { auth, path, add, skillId, linked, apiKey } = await setup()
  const id = await add('Gesture drawing')
  const route = path + '/' + id
  const log = () =>
    request(app)
      .post(route + '/log')
      .set(auth)
      .send({ xp: 100, date: '2000-01-01', skillId: linked })
      .expect(201)
  const first = await log()
  expect(first.body).toMatchObject({
    date: '2026-12-31',
    xp: 25,
    skillId,
    activity: 'Gesture drawing',
    activityId: id,
    source: 'activity',
  })
  expect(first.body.awards).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ skillId: linked, amount: 5 }),
    ]),
  )
  await request(app)
    .put(route)
    .set(auth)
    .send({ name: 'Study', xp: 50 })
    .expect(200)
  const second = await log()
  expect(second.body).toMatchObject({
    xp: 50,
    activityId: id,
    activity: 'Study',
  })
  const skills = async () =>
    (await request(app).get('/api/skills').set(auth)).body
  expect(await skills()).toMatchObject([
    { totalXp: 15, streakCount: 1, bestStreak: 1 },
    { totalXp: 75, streakCount: 1, bestStreak: 1 },
  ])
  const history = await request(app)
    .get('/api/v1/automation/xp-entries?source=activity')
    .set(await apiKey('reader'))
    .expect(200)
  expect(history.body.total).toBe(2)
  await request(app).delete(route).set(auth).expect(204)
  await request(app).get('/api/skill-activities').set(auth).expect(200, [])
  await request(app)
    .post(route + '/log')
    .set(auth)
    .expect(404)
  const entries = await request(app).get('/api/xp-entries').set(auth)
  expect(entries.body).toEqual(
    expect.arrayContaining([first.body, second.body]),
  )
  const edit = await request(app)
    .put('/api/xp-entries/' + first.body.id)
    .set(auth)
    .send({ date: '2026-12-30', xp: 1, activity: 'Correction' })
    .expect(200)
  expect(edit.body).toMatchObject({ activityId: id, source: 'activity', xp: 1 })
  expect(await skills()).toMatchObject([{ streakCount: 1 }, { streakCount: 2 }])
  await request(app)
    .delete('/api/xp-entries/' + second.body.id)
    .set(auth)
    .expect(204)
  expect(await skills()).toMatchObject([
    { totalXp: 0, streakCount: 0, bestStreak: 0 },
    { totalXp: 1, streakCount: 1 },
  ])
})

it('persists only complete orders and prevents cross-account and archived skill writes', async () => {
  const { auth, path, add, skillId, linked, apiKey } = await setup()
  const a = await add('A')
  const b = await add('B')
  const other = await setup('another')
  const foreign = await other.add('C')
  const order = (ids: string[]) =>
    request(app)
      .put(path + '/order')
      .set(auth)
      .send({ ids })
  await order([b, a]).expect(204)
  for (const ids of [[a], [a, a], [a, foreign]]) await order(ids).expect(409)
  const cards = await request(app).get('/api/skill-activities').set(auth)
  expect(cards.body).toMatchObject([{ id: b }, { id: a }])
  await request(app)
    .post(path + '/' + a + '/log')
    .set(other.auth)
    .expect(404)
  await request(app)
    .delete(path + '/' + foreign)
    .set(auth)
    .expect(404)
  await request(app)
    .put('/api/skill-activities/' + linked + '/' + a)
    .set(auth)
    .send({ name: 'Test', xp: 10 })
    .expect(404)
  await request(app)
    .post('/api/skills/' + skillId + '/archive')
    .set(auth)
    .expect(204)
  await request(app)
    .post(path + '/' + a + '/log')
    .set(auth)
    .expect(409)
  await request(app).get('/api/skill-activities').expect(401)
})

it('validates card inputs, checks the current XP limit again on log and rejects invalid dates', async () => {
  const { auth, path, add, skillId } = await setup()
  for (const xp of [0, -1, 1.5, 2001])
    await request(app)
      .post(path)
      .set(auth)
      .send({ name: 'Study', xp })
      .expect(400)
  await request(app).post(path).set(auth).send({ name: ' ', xp: 1 }).expect(400)
  const id = await add('Study')
  const settings = await request(app).get('/api/settings').set(auth)
  await request(app)
    .put('/api/settings')
    .set(auth)
    .send({ ...settings.body, maximumManualXp: 10 })
  await request(app)
    .post(path + '/' + id + '/log')
    .set(auth)
    .expect(400)
  await request(app)
    .post('/api/xp-entries')
    .set(auth)
    .send({ skillId, date: '2026-02-29', xp: 10 })
    .expect(400)
  await request(app).get('/api/xp-entries').set(auth).expect(200, [])
})

it('limits card discovery and logging to the API key owner and active cards', async () => {
  const { auth, apiKey, add, skillId, path } = await setup()
  const reader = await apiKey('reader')
  const writer = await apiKey('writer')
  const first = await add('Sketch')
  const second = await add('Study', 10)
  const other = await setup('other')
  const foreign = await other.add('Private')
  await request(app)
    .put(path + '/order')
    .set(auth)
    .send({ ids: [second, first] })
    .expect(204)
  await request(app).get(cardsPath).expect(401)
  await request(app).get(cardsPath).set(auth).expect(401)
  await request(app).post(logPath(first)).expect(401)
  await request(app).post(logPath(first)).set(reader).expect(403)
  await request(app).post(logPath(foreign)).set(writer).expect(404)
  for (const key of [reader, writer]) {
    await request(app)
      .get(cardsPath)
      .set(key)
      .expect(200, [
        { id: second, skillId, name: 'Study', xp: 10 },
        { id: first, skillId, name: 'Sketch', xp: 25 },
      ])
  }
  await request(app)
    .delete(path + '/' + first)
    .set(auth)
    .expect(204)
  await request(app).post(logPath(first)).set(writer).expect(404)
  await request(app)
    .get(cardsPath)
    .set(reader)
    .expect(200, [{ id: second, skillId, name: 'Study', xp: 10 }])
  await request(app)
    .post('/api/skills/' + skillId + '/archive')
    .set(auth)
    .expect(204)
  await request(app).get(cardsPath).set(writer).expect(200, [])
  await request(app).post(logPath(second)).set(writer).expect(409)
  await request(app).get('/api/xp-entries').set(auth).expect(200, [])
  await request(app).get('/api/xp-entries').set(other.auth).expect(200, [])
})

it('logs saved awards in account time, counts distinct completions and retries across midnight', async () => {
  const { auth, path, add, skillId, linked, apiKey } = await setup()
  const writer = await apiKey('writer')
  const reader = await apiKey('reader')
  const id = await add('Study')
  const key = { ...writer, 'Idempotency-Key': 'event-1' }
  const log = () => request(app).post(logPath(id))
  const first = await log()
    .set(key)
    .send({
      xp: 500,
      date: '2000-01-01',
      skillId: linked,
      activity: 'Override',
    })
    .expect(201)
  expect(first.body).toMatchObject({
    skillId,
    activityId: id,
    activity: 'Study',
    date: '2026-12-31',
    xp: 25,
    source: 'activity',
    origin: 'Assistant',
    awards: expect.arrayContaining([
      expect.objectContaining({ skillId, amount: 25, kind: 'direct' }),
      expect.objectContaining({ skillId: linked, amount: 5, kind: 'linked' }),
    ]),
  })
  await log().set(key).expect(200, first.body)
  await log().set(writer).expect(201)
  const day = await request(app)
    .get(
      automation + '/xp-entries?source=activity&from=2026-12-31&to=2026-12-31',
    )
    .set(reader)
    .expect(200)
  expect(day.body.total).toBe(2)
  expect(day.body.entries).toMatchObject([
    { activityId: id },
    { activityId: id },
  ])
  vi.setSystemTime(new Date('2027-01-01T07:01:00Z'))
  await request(app)
    .put(path + '/' + id)
    .set(auth)
    .send({ name: 'Reading', xp: 50 })
    .expect(200)
  await log().set(key).expect(200, first.body)
  const next = await log()
    .set(writer)
    .set('Idempotency-Key', 'event-2')
    .expect(201)
  expect(next.body).toMatchObject({
    date: '2027-01-01',
    xp: 50,
    activity: 'Reading',
    activityId: id,
  })
  const skills = await request(app)
    .get(automation + '/skills')
    .set(reader)
    .expect(200)
  expect(skills.body).toMatchObject([
    { id: linked, totalXp: 20, streakCount: 2, bestStreak: 2 },
    { id: skillId, totalXp: 100, streakCount: 2, bestStreak: 2 },
  ])
  await request(app)
    .delete(path + '/' + id)
    .set(auth)
    .expect(204)
  await log().set(key).expect(200, first.body)
})

it('scopes retries to an API key and rejects reuse for another card or direct award', async () => {
  const { apiKey, add, skillId } = await setup()
  const first = await add('First')
  const second = await add('Second')
  const writer = await apiKey('writer')
  const key = { ...writer, 'Idempotency-Key': 'same' }
  await request(app)
    .post(logPath(first))
    .set(writer)
    .set('Idempotency-Key', 'x'.repeat(201))
    .expect(400)
  await request(app).post(logPath(first)).set(key).expect(201)
  await request(app).post(logPath(second)).set(key).expect(409)
  await request(app)
    .post(automation + '/xp-entries')
    .set(key)
    .send({ skillId, xp: 25 })
    .expect(409)
  await request(app)
    .post(logPath(second))
    .set({ ...key, ...(await apiKey('writer')) })
    .expect(201)
  const history = await request(app)
    .get(automation + '/xp-entries')
    .set(writer)
    .expect(200)
  expect(history.body.total).toBe(2)
})

it('rolls back XP if the retry record fails and allows a clean retry', async () => {
  const { apiKey, add, auth } = await setup()
  const id = await add('Study')
  const writer = await apiKey('writer')
  const log = () =>
    request(app).post(logPath(id)).set(writer).set('Idempotency-Key', 'retry')
  database.connection.exec(`
    CREATE TEMP TRIGGER fail_record BEFORE INSERT ON idempotency_records
    BEGIN SELECT RAISE(ABORT, 'record failure'); END;
  `)
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    await log().expect(500)
    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'record failure' }),
    )
  } finally {
    error.mockRestore()
  }
  await request(app).get('/api/xp-entries').set(auth).expect(200, [])
  database.connection.exec('DROP TRIGGER fail_record')
  await log().expect(201)
  await log().expect(200)
})
