import { vi } from 'vitest';
import { makeUser } from './fixtures';
import type { UserDTO } from '../../src/types';

export interface FakeRequest {
  method: string;
  path: string;
  search: URLSearchParams;
  body: unknown;
}

export interface FakeReply {
  status?: number;
  body?: unknown;
}

type Handler = (request: FakeRequest) => FakeReply | Promise<FakeReply>;

interface Route {
  method: string;
  path: string | RegExp;
  handler: Handler;
}

function reply(body?: unknown, status = 200): FakeReply {
  return { body, status };
}

export class FakeServer {
  readonly requests: FakeRequest[] = [];
  readonly users = new Map<string, { user: UserDTO; password: string }>();
  private readonly routes: Route[] = [];
  private currentUser: UserDTO | null = null;

  readonly fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input), 'http://fake.test');
    const method = (init?.method ?? 'GET').toUpperCase();
    const request: FakeRequest = {
      method,
      path: url.pathname,
      search: url.searchParams,
      body: this.parseBody(init?.body),
    };
    this.requests.push(request);
    const route = [...this.routes].reverse().find(candidate =>
      candidate.method === method
      && (typeof candidate.path === 'string' ? candidate.path === request.path : candidate.path.test(request.path)),
    );
    const result = route
      ? await route.handler(request)
      : reply({ error: `Unhandled fake API request: ${method} ${url.pathname}${url.search}` }, 500);

    return result.status === 204
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify(result.body ?? {}), {
        status: result.status ?? 200,
        headers: { 'Content-Type': 'application/json' },
      });
  });

  constructor() {
    this.addUser(makeUser({ id: 'demo-user', username: 'Joe Shmo', email: 'joe@shmo.com' }), '12345678');
    this.on('GET', '/api/users/me', () => this.currentUser
      ? reply(this.currentUser)
      : reply({ error: 'Please log in.' }, 401));
    this.on('POST', '/api/auth/register', request => {
      const form = request.body as FormData;
      const email = String(form.get('email') ?? '').trim().toLowerCase();
      if ([...this.users.values()].some(entry => entry.user.email === email)) {
        return reply({ error: 'An account with this email already exists.' }, 409);
      }
      const user = makeUser({
        id: `user-${this.users.size + 1}`,
        email,
        username: String(form.get('username') ?? ''),
      });
      this.addUser(user, String(form.get('password') ?? ''));
      return reply(user);
    });
    this.on('POST', '/api/auth/login', request => {
      const body = request.body as { email?: string; password?: string };
      const entry = this.users.get(body.email?.toLowerCase() ?? '');
      if (!entry || entry.password !== body.password) {
        return reply({ error: 'Invalid email or password.' }, 401);
      }
      this.currentUser = entry.user;
      return reply(entry.user);
    });
    this.on('POST', '/api/auth/logout', () => {
      this.currentUser = null;
      return reply(undefined, 204);
    });
    this.on('PUT', '/api/users/me', request => {
      if (!this.currentUser) return reply({ error: 'Please log in.' }, 401);
      const form = request.body as FormData;
      const currentPassword = String(form.get('currentPassword') ?? '');
      const newPassword = String(form.get('newPassword') ?? '');
      const account = this.users.get(this.currentUser.email);
      if (newPassword && account?.password !== currentPassword) {
        return reply({ error: 'Current password is incorrect.' }, 400);
      }
      if (account && newPassword) account.password = newPassword;
      this.currentUser = {
        ...this.currentUser,
        username: String(form.get('username') ?? this.currentUser.username),
        isSharingPortfolio: form.has('isSharingPortfolio')
          ? String(form.get('isSharingPortfolio')) === 'true'
          : this.currentUser.isSharingPortfolio,
        avatarUrl: form.has('avatar') ? '/api/users/me/avatar' : this.currentUser.avatarUrl,
      };
      if (account) account.user = this.currentUser;
      return reply(this.currentUser);
    });
  }

  addUser(user: UserDTO, password = 'password') {
    this.users.set(user.email.toLowerCase(), { user, password });
    return user;
  }

  authenticate(user: UserDTO, password = 'password') {
    this.addUser(user, password);
    this.currentUser = user;
  }

  on(method: string, path: string | RegExp, handler: Handler) {
    this.routes.push({ method: method.toUpperCase(), path, handler });
  }

  respond(method: string, path: string | RegExp, body?: unknown, status = 200) {
    this.on(method, path, () => reply(body, status));
  }

  private parseBody(body: BodyInit | null | undefined): unknown {
    if (typeof body !== 'string') return body;
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
}

export function createFakeServer() {
  const server = new FakeServer();
  vi.stubGlobal('fetch', server.fetch);
  return server;
}
