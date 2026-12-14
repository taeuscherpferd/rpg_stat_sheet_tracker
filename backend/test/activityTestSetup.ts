import { expect } from 'vitest'
import request from 'supertest'
import type { createApp } from '../src/app.js'

export const automation = '/api/v1/automation'
export const cardsPath = automation + '/activities'
export const logPath = (id: string) => cardsPath + '/' + id + '/log'

export const createActivityAccount = async (
  app: ReturnType<typeof createApp>,
  username = 'artist',
) => {
  const account = await request(app)
    .post('/api/auth/register')
    .send({ username, password: 'long-password', timezone: 'America/Denver' })
    .expect(201)
  const auth = { Authorization: `Bearer ${account.body.token}` }
  const create = async (
    name: string,
    code: string,
    links: { targetSkillId: string; percentage: number }[] = [],
  ) => {
    const skill = await request(app)
      .post('/api/skills')
      .set(auth)
      .send({ name, code, links })
      .expect(201)
    return skill.body.id as string
  }
  const linked = await create('Art', 'ART')
  const skillId = await create('Drawing', 'DRW', [
    { targetSkillId: linked, percentage: 20 },
  ])
  const path = '/api/skill-activities/' + skillId
  const add = async (name: string, xp = 25) => {
    const response = await request(app)
      .post(path)
      .set(auth)
      .send({ name, xp })
      .expect(201)
    expect(response.body).toMatchObject({
      name,
      xp,
      skillId,
      id: expect.stringMatching(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/),
    })
    return response.body.id as string
  }
  const apiKey = async (preset: 'reader' | 'writer') => {
    const key = await request(app)
      .post('/api/api-keys')
      .set(auth)
      .send({ name: 'Assistant', preset })
      .expect(201)
    return { Authorization: 'Bearer ' + key.body.token }
  }
  return { auth, path, add, linked, skillId, apiKey }
}
