const activityId = {
  type: 'string',
  pattern: '^[0-7][0-9A-HJKMNP-TV-Z]{25}$',
} as const
export const idempotencyParameter = {
  name: 'Idempotency-Key',
  in: 'header',
  description:
    'Use a unique key per completion and reuse it only for retries with the same API key.',
  schema: { type: 'string', minLength: 1, maxLength: 200 },
} as const
export const xpResponse = (description: string) => ({
  description,
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/XpEntry' } },
  },
})
export const awardResponses = {
  '201': xpResponse('XP entry created'),
  '200': xpResponse('Previously created idempotent entry'),
  '400': { description: 'Invalid request or XP exceeds the account limit' },
  '401': { description: 'Missing, invalid, or revoked API key' },
  '403': { description: 'Writer API key required' },
  '409': { description: 'Idempotency key reused with a different payload' },
  '429': { description: 'Automation rate limit exceeded' },
} as const

export const activitySchema = {
  type: 'object',
  required: ['id', 'skillId', 'name', 'xp'],
  properties: {
    id: activityId,
    skillId: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    xp: { type: 'integer', minimum: 1 },
  },
} as const

const activityParameter = {
  name: 'activityId',
  in: 'path',
  required: true,
  schema: activityId,
} as const

const activityBody = (schema: 'ActivityCreate' | 'ActivityUpdate') => ({
  required: true,
  content: {
    'application/json': { schema: { $ref: `#/components/schemas/${schema}` } },
  },
})
const cardResponse = (description: string) => ({
  description,
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/Activity' } },
  },
})
const writeErrors = {
  '401': awardResponses['401'],
  '403': awardResponses['403'],
  '404': { description: 'Skill or activity unavailable to this account' },
  '409': { description: 'Skill is archived' },
  '429': awardResponses['429'],
} as const

export const activityPaths = {
  '/activities': {
    post: {
      operationId: 'createActivity',
      summary: 'Create a reusable activity (writer key required)',
      description:
        'Supply name, xp, and exactly one of skillCode or skillId. Each successful request appends one card without awarding XP. Use logActivity to record a completion.',
      requestBody: activityBody('ActivityCreate'),
      responses: {
        '201': cardResponse('Activity created'),
        '400': awardResponses['400'],
        ...writeErrors,
      },
    },
    get: {
      operationId: 'listActivities',
      summary: 'List configured activities for active skills',
      description:
        'Reader and writer keys can list their own cards in saved order within each skill. Use the returned id with logActivity.',
      responses: {
        '200': {
          description: 'Saved activity cards',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/Activity' },
              },
            },
          },
        },
        '401': awardResponses['401'],
        '429': awardResponses['429'],
      },
    },
  },
  '/activities/{activityId}': {
    put: {
      operationId: 'updateActivity',
      summary: 'Replace the activity name and XP reward (writer key required)',
      description:
        'Preserves the skill, card ID, order, and previous completions.',
      parameters: [activityParameter],
      requestBody: activityBody('ActivityUpdate'),
      responses: {
        '200': cardResponse('Activity updated'),
        '400': awardResponses['400'],
        ...writeErrors,
      },
    },
    delete: {
      operationId: 'deleteActivity',
      summary: 'Remove an activity card (writer key required)',
      description: 'Preserves past completions, XP, and streaks.',
      parameters: [activityParameter],
      responses: {
        '204': { description: 'Activity removed' },
        ...writeErrors,
      },
    },
  },
  '/activities/{activityId}/log': {
    post: {
      operationId: 'logActivity',
      summary: 'Log one configured activity (writer key required)',
      description:
        'No body required. Uses the saved name, XP and current skill links on the account’s local date. Counts as one activity completion. Retries with the same key and activity return the existing entry even after midnight or a card edit.',
      parameters: [activityParameter, idempotencyParameter],
      responses: {
        ...awardResponses,
        '404': {
          description: 'Activity missing, removed, or owned by another account',
        },
        '409': {
          description:
            'Archived skill or idempotency key already used for another request',
        },
      },
    },
  },
} as const
