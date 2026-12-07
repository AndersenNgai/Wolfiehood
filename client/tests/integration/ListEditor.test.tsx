import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makeFindStock, makeListDetails, makeListItem, makeUser } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('list editor', () => {
  it('adds a stock, supports keyboard undo and redo, and persists the published list', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    let list = makeListDetails({
      items: [makeListItem({ symbol: 'AAPL' }), makeListItem({ symbol: 'MSFT', name: 'Microsoft Corporation' })],
    });
    server.on('GET', '/api/lists/list-1', () => ({ body: list }));
    server.respond('GET', '/api/stocks', {
      stocks: [makeFindStock({ symbol: 'NVDA', name: 'NVIDIA Corporation' })],
      stockCount: 1,
      page: 1,
      totalPages: 1,
    });
    server.on('PUT', '/api/lists/list-1', request => {
      const changes = request.body as { description?: string | null; published?: boolean; items?: typeof list.items };
      list = {
        ...list,
        description: changes.description ?? list.description,
        published: changes.published ?? list.published,
        title: changes.published ? 'Published research picks' : list.title,
        items: changes.items ?? list.items,
      };
      return { body: list };
    });
    server.respond('GET', '/api/comments', { count: 0, comments: [] });

    renderApp({ path: '/lists/list-1', user: makeUser(), server });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const editor = screen.getByRole('dialog', { name: 'Edit List' });

    await user.type(within(editor).getByLabelText('Search for a stock to add'), 'NVDA');
    await user.click(within(editor).getByRole('button', { name: 'Search' }));
    await user.click(await within(editor).findByRole('button', { name: /NVDA NVIDIA Corporation/ }));
    expect(within(editor).getByText('NVDA')).toBeInTheDocument();

    await user.keyboard('{Control>}z{/Control}');
    expect(within(editor).queryByText('NVDA')).not.toBeInTheDocument();
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expect(within(editor).getByText('NVDA')).toBeInTheDocument();
    await user.clear(within(editor).getByLabelText('Description (optional)'));
    await user.type(within(editor).getByLabelText('Description (optional)'), 'Updated research');
    await user.click(within(editor).getByRole('button', { name: 'Publish' }));

    expect(await screen.findByRole('heading', { name: 'Published research picks' })).toBeInTheDocument();
    expect(list.description).toBe('Updated research');
    expect(list.items.map(item => item.symbol)).toEqual(['AAPL', 'MSFT', 'NVDA']);
    expect(list.published).toBe(true);
  });
});
