import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makeListSummary, makeUser, otherUserId } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('lists container', () => {
  it('lists the signed-in user’s lists and filters by owner and symbol', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    const ownList = makeListSummary();
    const otherList = makeListSummary({
      id: 'public-list',
      title: 'Public technology picks',
      ownerId: otherUserId,
      ownerUsername: 'Other Investor',
      published: true,
      previewSymbols: ['MSFT'],
      stocksCount: 1,
    });
    server.on('GET', '/api/lists', request => {
      const owner = request.search.get('ownerUsername');
      const symbol = request.search.get('symbol');
      const lists = owner === 'Other Investor' && symbol === 'MSFT' ? [otherList] : [ownList];
      return { body: { lists, totalCount: lists.length, page: 1, totalPages: 1 } };
    });

    renderApp({ path: '/lists', user: makeUser(), server });
    expect(await screen.findByRole('heading', { name: 'My Recommendation Lists' })).toBeInTheDocument();
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();

    await user.type(screen.getByLabelText("Owner's user name"), 'Other Investor');
    await user.type(screen.getByLabelText('Symbol'), 'msft');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Public technology picks')).toBeInTheDocument();
    expect(server.requests.some(request =>
      request.path === '/api/lists'
      && request.search.get('ownerUsername') === 'Other Investor'
      && request.search.get('symbol') === 'MSFT',
    )).toBe(true);

    const sortSelect = screen.getByLabelText('Sort by') as HTMLSelectElement;
    await user.selectOptions(sortSelect, sortSelect.options[1].value);
    await waitFor(() => expect(server.requests.filter(request => request.path === '/api/lists').length).toBeGreaterThan(2));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByLabelText("Owner's user name")).toHaveValue('');
    expect(screen.getByLabelText('Symbol')).toHaveValue('');
  });
});
