// Fake API responses so the UI can be previewed before the backend exists.
// This file was written with help from Claude Code.
// Turned on with VITE_USE_MOCK=true in .env. Changes only last until the page reloads.

// Change role to 'user' to see what a normal user sees.
// Set totalRequests to 20 or more and freeCallsExhausted to true to see the free-call warning.
const fakeUser = {
  id: 1, email: 'admin@admin.com', role: 'admin', totalRequests: 7, freeCallLimit: 20, freeCallsExhausted: false,
};

let nextId = 3;

const fakeEvents = [
  {
    id: 2, eventId: 'mock-2', maxHealth: 100, previousHealth: 70, currentHealth: 40, healthLost: 30,
    suggestedSeconds: 1.5, approvedSeconds: 1.5, decidedBy: 'ai',
    reason: 'Jev chose 1.5 s for this hit (82% confident).',
    status: 'queued', firedAt: null, createdAt: '2026-11-29T18:30:00Z',
  },
  {
    id: 1, eventId: 'mock-1', maxHealth: 100, previousHealth: 100, currentHealth: 90, healthLost: 10,
    suggestedSeconds: 0.5, approvedSeconds: 0.5, decidedBy: 'formula',
    reason: 'Jev was unavailable, so a backup formula chose the firing time.',
    status: 'fired', firedAt: '2026-11-28T12:00:05Z', createdAt: '2026-11-28T12:00:00Z',
  },
];

const fakeUsers = [
  { id: 1, email: 'admin@admin.com', role: 'admin', createdAt: '2026-11-01', totalRequests: 7 },
  { id: 2, email: 'john@john.com', role: 'user', createdAt: '2026-11-02', totalRequests: 12 },
];

interface HealthBody { previousHealth: number; currentHealth: number; maxHealth?: number }

function fakeEvent(id: number, { previousHealth, currentHealth, maxHealth = 100 }: HealthBody) {
  return {
    id, eventId: `mock-${id}`, maxHealth, previousHealth, currentHealth,
    healthLost: previousHealth - currentHealth,
    suggestedSeconds: 1.5, approvedSeconds: 1, decidedBy: 'ai',
    reason: 'Jev chose 1.5 s for this hit (82% confident). Capped at 1 s by the safety limit.',
    status: 'queued', firedAt: null, createdAt: new Date().toISOString(),
  };
}

function replaceById<T extends { id: number }>(list: T[], id: number, item: T) {
  const index = list.findIndex((entry) => entry.id === id);
  if (index !== -1) list[index] = item;
}

function removeById<T extends { id: number }>(list: T[], id: number) {
  const index = list.findIndex((entry) => entry.id === id);
  if (index !== -1) list.splice(index, 1);
}

export function mockResponse(path: string, method: string, body: unknown): unknown {
  const eventMatch = path.match(/^\/api\/v1\/health-events\/(\d+)$/);
  const userMatch = path.match(/^\/api\/v1\/admin\/users\/(\d+)$/);
  const route = `${method} ${eventMatch ? '/api/v1/health-events/:id' : userMatch ? '/api/v1/admin/users/:id' : path}`;
  const id = Number(eventMatch?.[1] ?? userMatch?.[1]);

  switch (route) {
    case 'POST /api/v1/auth/login':
    case 'POST /api/v1/auth/register':
    case 'GET /api/v1/users/me':
      return { user: fakeUser };
    case 'PATCH /api/v1/users/me':
      Object.assign(fakeUser, { email: (body as { email?: string }).email ?? fakeUser.email });
      return { user: fakeUser };

    case 'GET /api/v1/health-events':
      return { events: fakeEvents };
    case 'POST /api/v1/health-events': {
      const event = fakeEvent(nextId++, body as HealthBody);
      fakeEvents.unshift(event);
      return { event };
    }
    case 'PUT /api/v1/health-events/:id': {
      const event = fakeEvent(id, body as HealthBody);
      replaceById(fakeEvents, id, event);
      return { event };
    }
    case 'DELETE /api/v1/health-events/:id':
      removeById(fakeEvents, id);
      return null;

    case 'GET /api/v1/admin/users':
      return { users: fakeUsers };
    case 'POST /api/v1/admin/users': {
      const { email, role } = body as { email: string; role: string };
      const user = { id: nextId++, email, role, createdAt: new Date().toISOString(), totalRequests: 0 };
      fakeUsers.push(user);
      return { user };
    }
    case 'PATCH /api/v1/admin/users/:id': {
      const user = { ...fakeUsers.find((entry) => entry.id === id)!, ...(body as object) };
      replaceById(fakeUsers, id, user);
      return { user };
    }
    case 'DELETE /api/v1/admin/users/:id':
      removeById(fakeUsers, id);
      return null;

    case 'GET /api/v1/admin/stats':
      return {
        stats: [
          { method: 'POST', endpoint: '/api/v1/health-events', requests: 19 },
          { method: 'PUT', endpoint: '/api/v1/health-events/:id', requests: 3 },
          { method: 'DELETE', endpoint: '/api/v1/health-events/:id', requests: 2 },
        ],
      };
    default:
      return null;
  }
}
