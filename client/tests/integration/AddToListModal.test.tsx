import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import {
  makeListDetails,
  makeListSummary,
  makePortfolio,
  makeResearchStock,
  makeUser,
  otherUserId,
} from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('add stock to list flow', () => {
  it('offers only the owner’s drafts and adds the stock to the selected draft', async () => {
    const user = userEvent.setup();
    const account = makeUser();
    const server = createFakeServer();
    let draft = makeListDetails({ id: 'my-draft', description: 'Research list' });
    const publishedList = makeListSummary({
      id: 'published-list',
      title: 'Published picks',
      ownerId: otherUserId,
      ownerUsername: 'Other Investor',
      published: true,
    });
    server.respond('GET', '/api/stocks/AAPL', makeResearchStock());
    server.respond('GET', '/api/portfolio', makePortfolio());
    server.respond('GET', '/api/lists', {
      lists: [
        makeListSummary({ id: draft.id, description: draft.description }),
        publishedList,
      ],
      totalCount: 2,
      page: 1,
      totalPages: 1,
    });
    server.on('GET', '/api/lists/my-draft', () => ({ body: draft }));
    server.on('PUT', '/api/lists/my-draft', request => {
      draft = { ...draft, items: (request.body as { items: typeof draft.items }).items };
      return { body: draft };
    });

    renderApp({ path: '/stocks/AAPL', user: account, server });
    await user.click(await screen.findByRole('button', { name: 'Add to List' }));
    const selector = await screen.findByLabelText('Draft');
    expect(selector).toHaveTextContent('Research list');
    expect(selector).not.toHaveTextContent('Published picks');
    await user.selectOptions(selector, 'my-draft');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(await screen.findByRole('link', { name: 'AAPL' })).toBeInTheDocument();
    await waitFor(() => expect(draft.items).toEqual([
      { symbol: 'AAPL', name: 'Apple Inc.', rating: 'BUY', targetPrice: null, note: null },
    ]));
    expect(server.requests.some(request => request.method === 'PUT' && request.path === '/api/lists/my-draft')).toBe(true);
  });

  it('shows draft-loading failures in the modal', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    server.respond('GET', '/api/stocks/AAPL', makeResearchStock());
    server.respond('GET', '/api/portfolio', makePortfolio());
    server.respond('GET', '/api/lists', { error: 'Could not load drafts.' }, 503);
    renderApp({ path: '/stocks/AAPL', user: makeUser(), server });

    await user.click(await screen.findByRole('button', { name: 'Add to List' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load drafts.');
  });
});
