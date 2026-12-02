// OpenAPI 3 description of the API, served with Swagger UI at /doc/.
// Example error messages come from lang/en/messages.js, so the docs match what the API sends.
// This file was written with help from Claude Code.
import { config } from '../config/env.js';
import { messages } from '../lang/en/messages.js';

const json = (schema, example) => ({ 'application/json': { schema, ...(example && { example }) } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const error = (description, message) => ({
  description,
  content: json(ref('Error'), { error: message }),
});

// Free-call headers sent on every authenticated response.
const usageHeaders = {
  'X-Api-Calls-Used': { $ref: '#/components/headers/ApiCallsUsed' },
  'X-Free-Calls-Limit': { $ref: '#/components/headers/FreeCallsLimit' },
  'X-Free-Calls-Exhausted': { $ref: '#/components/headers/FreeCallsExhausted' },
};
const ok = (description, schema, example, status = 200) => ({
  [status]: { description, headers: usageHeaders, content: json(schema, example) },
});
const noContent = (description) => ({ 204: { description, headers: usageHeaders } });

// Errors any logged-in endpoint can return.
const authErrors = {
  401: { $ref: '#/components/responses/Unauthorized' },
  500: { $ref: '#/components/responses/ServerError' },
};
const adminErrors = { ...authErrors, 403: { $ref: '#/components/responses/Forbidden' } };
const idParam = (what) => ({
  name: 'id', in: 'path', required: true, description: `${what} id`, schema: { type: 'integer', minimum: 1 },
});
const body = (schema, example) => ({ required: true, content: json(schema, example) });

const exampleEvent = {
  id: 12,
  eventId: '3f0c6c1e-2c55-4a39-9a51-8e8f2f3a1d10',
  maxHealth: 100,
  previousHealth: 100,
  currentHealth: 40,
  healthLost: 60,
  suggestedSeconds: 2,
  approvedSeconds: 2,
  decidedBy: 'ai',
  reason: messages.healthEvents.jevReason('2', 0.91),
  status: 'fired',
  firedAt: '2026-11-30T18:30:01.000Z',
  createdAt: '2026-11-30T18:30:00.000Z',
};
const exampleAdminUser = {
  id: 2, email: 'john@john.com', role: 'user', createdAt: '2026-11-01T12:00:00.000Z', totalRequests: 14,
};

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Health-Reactive Toy Blaster API',
    version: '1.0.0',
    description:
      'All endpoints are under **/api/v1/**. Requests and responses are JSON; errors are `{ "error": "message" }`.\n\n' +
      '**Authentication:** `POST /api/v1/auth/login` sets a signed JWT in the HttpOnly `token` cookie (valid 1 hour). ' +
      'Browsers send it automatically; in Swagger UI, call login first and "Try it out" will use the cookie.\n\n' +
      `**Free API calls:** every user gets ${config.freeApiCalls} free calls. Every authenticated request counts, ` +
      'except `GET /api/v1/users/me`; register, login and logout never count. Authenticated responses carry ' +
      '`X-Api-Calls-Used`, `X-Free-Calls-Limit` and `X-Free-Calls-Exhausted`. ' +
      'After the allowance is used up, requests still succeed and `X-Free-Calls-Exhausted` is `true`.',
  },
  servers: [{ url: '/', description: 'This server' }],
  tags: [
    { name: 'Auth', description: 'Register, log in and log out' },
    { name: 'Account', description: 'The logged-in user\'s own account' },
    { name: 'Health events', description: 'AI-decided firing times for hits the player takes (own events only)' },
    { name: 'Admin', description: 'Administrator only: user management and usage statistics' },
  ],
  paths: {
    '/api/v1/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create a user account',
        requestBody: body(ref('Credentials'), { email: 'new.player@example.com', password: 'correct horse' }),
        responses: {
          201: {
            description: 'Account created (role "user"). Does not log in.',
            content: json(
              { type: 'object', properties: { user: ref('User') } },
              { user: { id: 7, email: 'new.player@example.com', role: 'user' } },
            ),
          },
          400: error('Invalid email or empty password', messages.users.invalidEmail),
          409: error('Email already registered', messages.auth.emailTaken),
          500: { $ref: '#/components/responses/ServerError' },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in',
        description: 'Sets the `token` cookie (HttpOnly, 1 hour; `SameSite=None; Secure` in production).',
        requestBody: body(ref('Credentials'), { email: 'john@john.com', password: '123' }),
        responses: {
          200: {
            description: 'Logged in',
            headers: {
              'Set-Cookie': { description: 'token=<JWT>; HttpOnly; Path=/; Max-Age=3600', schema: { type: 'string' } },
            },
            content: json(
              { type: 'object', properties: { user: ref('User') } },
              { user: { id: 2, email: 'john@john.com', role: 'user' } },
            ),
          },
          400: error('Missing or malformed email/password', messages.auth.invalidInput),
          401: error('Wrong email or password', messages.auth.invalidCredentials),
          500: { $ref: '#/components/responses/ServerError' },
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out (clears the cookie)',
        responses: {
          200: {
            description: 'Logged out',
            content: json({ type: 'object', properties: { message: { type: 'string' } } }, { message: messages.auth.loggedOut }),
          },
        },
      },
    },

    '/api/v1/users/me': {
      get: {
        tags: ['Account'],
        summary: 'Current user and free-call usage',
        description: 'Does not count towards the free calls.',
        security: [{ cookieAuth: [] }],
        responses: {
          ...ok('The logged-in user', { type: 'object', properties: { user: ref('CurrentUser') } }, {
            user: {
              id: 2, email: 'john@john.com', role: 'user',
              totalRequests: 21, freeCallLimit: config.freeApiCalls, freeCallsExhausted: true,
            },
          }),
          ...authErrors,
        },
      },
      patch: {
        tags: ['Account'],
        summary: 'Change own email and/or password',
        description: 'Requires the current password. The role cannot be changed here.',
        security: [{ cookieAuth: [] }],
        requestBody: body(ref('AccountUpdate'), { currentPassword: '123', email: 'john.smith@example.com' }),
        responses: {
          ...ok('Updated', { type: 'object', properties: { user: ref('User') } }, {
            user: { id: 2, email: 'john.smith@example.com', role: 'user' },
          }),
          400: error('Nothing to change, or an invalid email/password', messages.users.nothingToUpdate),
          403: error('Current password is wrong', messages.users.wrongPassword),
          409: error('Email already registered', messages.auth.emailTaken),
          ...authErrors,
        },
      },
      delete: {
        tags: ['Account'],
        summary: 'Delete own account',
        description:
          'Requires the current password. Also deletes the user\'s health events and usage history, and clears the cookie.',
        security: [{ cookieAuth: [] }],
        requestBody: body(
          { type: 'object', required: ['currentPassword'], properties: { currentPassword: { type: 'string' } } },
          { currentPassword: '123' },
        ),
        responses: {
          ...noContent('Account deleted and logged out'),
          403: error('Current password is wrong', messages.users.wrongPassword),
          409: error('The only administrator cannot be deleted', messages.users.lastAdmin),
          ...authErrors,
        },
      },
    },

    '/api/v1/health-events': {
      get: {
        tags: ['Health events'],
        summary: 'List own health events (newest first)',
        security: [{ cookieAuth: [] }],
        responses: {
          ...ok('The user\'s events', { type: 'object', properties: { events: { type: 'array', items: ref('HealthEvent') } } }, {
            events: [exampleEvent],
          }),
          ...authErrors,
        },
      },
      post: {
        tags: ['Health events'],
        summary: 'Send a hit: the AI decides how long the blaster fires',
        description:
          'Jev (TypeSafe System One, model `jev-latest`) picks a firing time from 0.5, 1, 1.5 or 2 seconds. ' +
          `The server treats that as untrusted and caps it at ${config.maxFireSeconds} s (approvedSeconds). ` +
          'If Jev is unavailable, a formula decides instead (decidedBy "formula"). No health lost means 0 seconds. ' +
          'The blaster then fires for approvedSeconds: status becomes "fired" (with firedAt), or "blocked" if it ' +
          'is 0 seconds or the turret is not armed or unreachable.',
        security: [{ cookieAuth: [] }],
        requestBody: body(ref('HealthEventInput'), { previousHealth: 100, currentHealth: 40 }),
        responses: {
          ...ok('Event stored and sent to the blaster', { type: 'object', properties: { event: ref('HealthEvent') } }, {
            event: exampleEvent,
          }, 201),
          400: error('Invalid health values', messages.healthEvents.invalidHealth),
          ...authErrors,
        },
      },
    },
    '/api/v1/health-events/{id}': {
      parameters: [idParam('Health event')],
      get: {
        tags: ['Health events'],
        summary: 'Get one own health event',
        security: [{ cookieAuth: [] }],
        responses: {
          ...ok('The event', { type: 'object', properties: { event: ref('HealthEvent') } }, { event: exampleEvent }),
          404: error('No such event, or it belongs to another user', messages.healthEvents.notFound),
          ...authErrors,
        },
      },
      put: {
        tags: ['Health events'],
        summary: 'Replace the health values; the AI decides again',
        description: 'Only events still `queued` can change.',
        security: [{ cookieAuth: [] }],
        requestBody: body(ref('HealthEventInput'), { previousHealth: 100, currentHealth: 90 }),
        responses: {
          ...ok('Updated event', { type: 'object', properties: { event: ref('HealthEvent') } }, {
            event: {
              ...exampleEvent, currentHealth: 90, healthLost: 10, suggestedSeconds: 0.5, approvedSeconds: 0.5,
              reason: messages.healthEvents.jevReason('0.5', 0.88),
            },
          }),
          400: error('Invalid health values', messages.healthEvents.invalidHealth),
          404: error('No such event, or it belongs to another user', messages.healthEvents.notFound),
          409: error('Event already fired or blocked', messages.healthEvents.notEditable),
          ...authErrors,
        },
      },
      delete: {
        tags: ['Health events'],
        summary: 'Delete one own health event',
        security: [{ cookieAuth: [] }],
        responses: {
          ...noContent('Deleted'),
          404: error('No such event, or it belongs to another user', messages.healthEvents.notFound),
          ...authErrors,
        },
      },
    },

    '/api/v1/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'All users with their request counts',
        security: [{ cookieAuth: [] }],
        responses: {
          ...ok('Users', { type: 'object', properties: { users: { type: 'array', items: ref('AdminUser') } } }, {
            users: [
              { id: 1, email: 'admin@admin.com', role: 'admin', createdAt: '2026-11-01T12:00:00.000Z', totalRequests: 9 },
              exampleAdminUser,
            ],
          }),
          ...adminErrors,
        },
      },
      post: {
        tags: ['Admin'],
        summary: 'Create a user with a chosen role',
        security: [{ cookieAuth: [] }],
        requestBody: body(ref('AdminUserCreate'), { email: 'tom@example.com', password: 'secret', role: 'user' }),
        responses: {
          ...ok('Created', { type: 'object', properties: { user: ref('AdminUser') } }, {
            user: { id: 8, email: 'tom@example.com', role: 'user', createdAt: '2026-11-30T18:30:00.000Z', totalRequests: 0 },
          }, 201),
          400: error('Invalid email, password or role', messages.users.invalidRole),
          409: error('Email already registered', messages.auth.emailTaken),
          ...adminErrors,
        },
      },
    },
    '/api/v1/admin/users/{id}': {
      parameters: [idParam('User')],
      get: {
        tags: ['Admin'],
        summary: 'One user with their request count',
        security: [{ cookieAuth: [] }],
        responses: {
          ...ok('The user', { type: 'object', properties: { user: ref('AdminUser') } }, { user: exampleAdminUser }),
          404: error('No such user', messages.users.notFound),
          ...adminErrors,
        },
      },
      patch: {
        tags: ['Admin'],
        summary: 'Change a user\'s email, password and/or role',
        description: 'Only the fields sent are changed. The last administrator cannot be demoted.',
        security: [{ cookieAuth: [] }],
        requestBody: body(ref('AdminUserUpdate'), { role: 'admin' }),
        responses: {
          ...ok('Updated', { type: 'object', properties: { user: ref('AdminUser') } }, {
            user: { ...exampleAdminUser, role: 'admin' },
          }),
          400: error('Nothing to change, or an invalid value', messages.users.nothingToUpdate),
          404: error('No such user', messages.users.notFound),
          409: error('Email taken, or this is the last administrator', messages.users.lastAdmin),
          ...adminErrors,
        },
      },
      delete: {
        tags: ['Admin'],
        summary: 'Delete a user (and their health events and usage history)',
        security: [{ cookieAuth: [] }],
        responses: {
          ...noContent('Deleted'),
          404: error('No such user', messages.users.notFound),
          409: error('This is the last administrator', messages.users.lastAdmin),
          ...adminErrors,
        },
      },
    },
    '/api/v1/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Requests served per endpoint',
        description: 'Numeric ids in paths are grouped as `:id`.',
        security: [{ cookieAuth: [] }],
        responses: {
          ...ok('Statistics', { type: 'object', properties: { stats: { type: 'array', items: ref('EndpointStat') } } }, {
            stats: [
              { method: 'POST', endpoint: '/api/v1/health-events', requests: 79 },
              { method: 'PUT', endpoint: '/api/v1/health-events/:id', requests: 24 },
            ],
          }),
          ...adminErrors,
        },
      },
    },
  },

  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'token',
        description: 'JWT set by POST /api/v1/auth/login (HttpOnly, so it cannot be read or pasted by scripts).',
      },
    },
    headers: {
      ApiCallsUsed: {
        description: 'API calls this user has made, including this one if it counts',
        schema: { type: 'integer', example: 21 },
      },
      FreeCallsLimit: {
        description: 'Free API calls each user gets',
        schema: { type: 'integer', example: config.freeApiCalls },
      },
      FreeCallsExhausted: {
        description: '"true" once all free calls are used. The request was still served.',
        schema: { type: 'string', enum: ['true', 'false'], example: 'true' },
      },
    },
    responses: {
      Unauthorized: error('Not logged in, or the token is missing, expired or invalid', messages.auth.notAuthenticated),
      Forbidden: error('Logged in but not an administrator', messages.auth.notAdmin),
      ServerError: error('Unexpected server error', messages.common.serverError),
    },
    schemas: {
      Error: {
        type: 'object',
        required: ['error'],
        properties: { error: { type: 'string', description: 'Message that can be shown to the user' } },
      },
      Role: { type: 'string', enum: ['user', 'admin'] },
      Credentials: {
        type: 'object',
        required: ['email', 'password'],
        properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 1 } },
      },
      User: {
        type: 'object',
        properties: { id: { type: 'integer' }, email: { type: 'string' }, role: ref('Role') },
      },
      CurrentUser: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          email: { type: 'string' },
          role: ref('Role'),
          totalRequests: { type: 'integer', description: 'Counted API calls so far' },
          freeCallLimit: { type: 'integer' },
          freeCallsExhausted: { type: 'boolean' },
        },
      },
      AccountUpdate: {
        type: 'object',
        required: ['currentPassword'],
        properties: {
          currentPassword: { type: 'string' },
          email: { type: 'string', format: 'email' },
          newPassword: { type: 'string', minLength: 1 },
        },
      },
      AdminUser: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          email: { type: 'string' },
          role: ref('Role'),
          createdAt: { type: 'string', format: 'date-time' },
          totalRequests: { type: 'integer' },
        },
      },
      AdminUserCreate: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1 },
          role: { type: 'string', enum: ['user', 'admin'], default: 'user' },
        },
      },
      AdminUserUpdate: {
        type: 'object',
        minProperties: 1,
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1 },
          role: ref('Role'),
        },
      },
      HealthEventInput: {
        type: 'object',
        required: ['previousHealth', 'currentHealth'],
        properties: {
          previousHealth: { type: 'integer', minimum: 0, description: 'At most maxHealth' },
          currentHealth: { type: 'integer', minimum: 0, description: 'At most previousHealth' },
          maxHealth: { type: 'integer', minimum: 1, default: 100 },
        },
      },
      HealthEvent: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          eventId: { type: 'string', format: 'uuid' },
          maxHealth: { type: 'integer' },
          previousHealth: { type: 'integer' },
          currentHealth: { type: 'integer' },
          healthLost: { type: 'integer' },
          suggestedSeconds: { type: 'number', description: 'Firing time the AI (or formula) asked for' },
          approvedSeconds: { type: 'number', description: 'After the server\'s safety cap' },
          decidedBy: { type: 'string', enum: ['ai', 'formula'] },
          reason: { type: 'string', description: 'Why this time was chosen' },
          status: { type: 'string', enum: ['queued', 'fired', 'blocked'], description: 'fired: the blaster fired. blocked: it did not (0 s, not armed, or unreachable)' },
          firedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      EndpointStat: {
        type: 'object',
        properties: { method: { type: 'string' }, endpoint: { type: 'string' }, requests: { type: 'integer' } },
      },
    },
  },
};
