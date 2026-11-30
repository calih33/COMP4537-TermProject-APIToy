// class ApiClient: calls the API server (separate origin), sends credentials.
// This file was written with help from Claude code.

import { messages } from '../lang/en/messages';
import { mockResponse } from './mockData';

export type Role = 'user' | 'admin';

export interface CurrentUser {
    id: number;
    email: string;
    role: Role;
    totalRequests: number;      // counted API calls so far
    freeCallLimit: number;
    freeCallsExhausted: boolean; // all free calls used (requests still work)
}

// Free-call usage the server reports in headers on every logged-in response.
export interface UsageInfo {
    used: number;
    limit: number;
    exhausted: boolean;
}

const USAGE_HEADERS = {
    used: 'X-Api-Calls-Used',
    limit: 'X-Free-Calls-Limit',
    exhausted: 'X-Free-Calls-Exhausted',
};

export type HealthEventStatus = 'queued' | 'fired' | 'blocked';

export interface HealthEvent {
    id: number;
    eventId: string;
    maxHealth: number;
    previousHealth: number;
    currentHealth: number;
    healthLost: number;
    suggestedSeconds: number; // how long the AI wants to fire
    approvedSeconds: number;  // after the safety check caps it
    decidedBy: 'ai' | 'formula';
    reason: string;
    status: HealthEventStatus; // only 'queued' events can be edited
    firedAt: string | null;
    createdAt: string;
}

export interface AdminUserRow {
    id: number;
    email: string;
    role: Role;
    createdAt: string;
    totalRequests: number;
}

export interface EndpointStat {
    method: string;
    endpoint: string;
    requests: number;
}

// Only the fields that are set get changed.
export interface AccountChanges {
    email?: string;
    newPassword?: string;
}

export interface AdminUserChanges {
    email?: string;
    password?: string;
    role?: Role;
}

export class ApiError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

class ApiClient {
    private readonly baseUrl: string;
    private readonly usageListeners = new Set<(usage: UsageInfo) => void>();

    constructor(baseUrl: string) {
        this.baseUrl = baseUrl.replace(/\/$/, '');
    }

    private async request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
        if (import.meta.env.VITE_USE_MOCK === 'true') {
            await new Promise((resolve) => setTimeout(resolve, 500)); // fake network delay
            return mockResponse(path, method, body) as T;
        }
        const response = await fetch(this.baseUrl + path, {
            method,
            credentials: 'include',
            headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
        });

        this.reportUsage(response.headers);

        // DELETE responses are 204 with no body, which ends up as null here.
        const data = await response.json().catch(() => null);

        if (!response.ok) {
            throw new ApiError(response.status, data?.error ?? messages.common.genericError);
        }
        return data as T;
    }

    // Calls listener whenever a response reports the user's free-call usage.
    // Returns a function that stops listening.
    onUsage(listener: (usage: UsageInfo) => void) {
        this.usageListeners.add(listener);
        return () => {
            this.usageListeners.delete(listener);
        };
    }

    private reportUsage(headers: Headers) {
        const used = headers.get(USAGE_HEADERS.used);
        const limit = headers.get(USAGE_HEADERS.limit);
        if (used === null || limit === null) return; // not a logged-in request
        const usage: UsageInfo = {
            used: Number(used),
            limit: Number(limit),
            exhausted: headers.get(USAGE_HEADERS.exhausted) === 'true',
        };
        this.usageListeners.forEach((listener) => listener(usage));
    }

    // ---- Auth ----

    async login(email: string, password: string) {
        const data = await this.request<{ user: CurrentUser }>(
            '/api/v1/auth/login', 'POST', { email, password },
        );
        return data.user;
    }

    async register(email: string, password: string) {
        const data = await this.request<{ user: CurrentUser }>(
            '/api/v1/auth/register', 'POST', { email, password },
        );
        return data.user;
    }

    logout() {
        return this.request<void>('/api/v1/auth/logout', 'POST');
    }

    // ---- Own account ----

    async getMe() {
        const data = await this.request<{ user: CurrentUser }>('/api/v1/users/me');
        return data.user;
    }

    async updateMe(currentPassword: string, changes: AccountChanges) {
        const data = await this.request<{ user: Omit<CurrentUser, 'totalRequests'> }>(
            '/api/v1/users/me', 'PATCH', { currentPassword, ...changes },
        );
        return data.user;
    }

    deleteMe(currentPassword: string) {
        return this.request<void>('/api/v1/users/me', 'DELETE', { currentPassword });
    }

    // ---- Health events (own only) ----

    async getHealthEvents() {
        const data = await this.request<{ events: HealthEvent[] }>('/api/v1/health-events');
        return data.events;
    }

    async sendHealthEvent(previousHealth: number, currentHealth: number) {
        const data = await this.request<{ event: HealthEvent }>(
            '/api/v1/health-events', 'POST', { previousHealth, currentHealth },
        );
        return data.event;
    }

    async updateHealthEvent(id: number, previousHealth: number, currentHealth: number, maxHealth: number) {
        const data = await this.request<{ event: HealthEvent }>(
            `/api/v1/health-events/${id}`, 'PUT', { previousHealth, currentHealth, maxHealth },
        );
        return data.event;
    }

    deleteHealthEvent(id: number) {
        return this.request<void>(`/api/v1/health-events/${id}`, 'DELETE');
    }

    // ---- Admin ----

    async getAllUsers() {
        const data = await this.request<{ users: AdminUserRow[] }>('/api/v1/admin/users');
        return data.users;
    }

    async createUser(email: string, password: string, role: Role) {
        const data = await this.request<{ user: AdminUserRow }>(
            '/api/v1/admin/users', 'POST', { email, password, role },
        );
        return data.user;
    }

    async updateUser(id: number, changes: AdminUserChanges) {
        const data = await this.request<{ user: AdminUserRow }>(
            `/api/v1/admin/users/${id}`, 'PATCH', changes,
        );
        return data.user;
    }

    deleteUser(id: number) {
        return this.request<void>(`/api/v1/admin/users/${id}`, 'DELETE');
    }

    async getEndpointStats() {
        const data = await this.request<{ stats: EndpointStat[] }>('/api/v1/admin/stats');
        return data.stats;
    }
}

export const api = new ApiClient(import.meta.env.VITE_API_URL ?? '');
