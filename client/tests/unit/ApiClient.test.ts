import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../src/api/ApiClient';

const ownerId = '00000000-0000-4000-8000-000000000001';
const otherId = '00000000-0000-4000-8000-000000000002';

function summary(id: string, published: boolean) {
  return {
    id,
    title: 'Draft',
    ownerId,
    ownerUsername: 'Test User',
    description: null,
    published,
    previewSymbols: [],
    stocksCount: 0,
    likesCount: 0,
    commentsCount: 0,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiClient', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads every list page and returns only the current user’s drafts', async () => {
    fetchMock
      .mockResolvedValueOnce(response({
        id: ownerId,
        username: 'Test User',
        email: 'test@example.com',
        avatarUrl: null,
        isSharingPortfolio: true,
      }))
      .mockResolvedValueOnce(response({
        lists: [summary('own-draft', false), summary('own-published', true), { ...summary('other-draft', false), ownerId: otherId }],
        totalCount: 26,
        page: 1,
        totalPages: 2,
      }))
      .mockResolvedValueOnce(response({
        lists: [summary('last-draft', false)],
        totalCount: 26,
        page: 2,
        totalPages: 2,
      }));

    await expect(ApiClient.get().getMyDrafts()).resolves.toEqual([
      summary('own-draft', false),
      summary('last-draft', false),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toContain('/api/lists?sort=datenewold&page=1');
    expect(fetchMock.mock.calls[2][0]).toContain('/api/lists?sort=datenewold&page=2');
  });

  it('refuses to load drafts without an authenticated user', async () => {
    fetchMock.mockResolvedValueOnce(response({ error: 'Please log in.' }, 401));
    await expect(ApiClient.get().getMyDrafts()).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
