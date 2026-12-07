import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makeFindStock, makeMarketOverview } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('application shell', () => {
  it('lets a guest continue from Welcome to Markets and browse stock results', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    server.respond('GET', '/api/market', makeMarketOverview());
    server.respond('GET', '/api/stocks', {
      stocks: [makeFindStock()],
      stockCount: 1,
      page: 1,
      totalPages: 1,
    });

    renderApp({ server });
    expect(screen.getByRole('heading', { name: 'Wolfiehood' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Continue as Guest' }));

    expect(await screen.findByRole('heading', { name: 'Markets' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Find Stocks' })).toBeInTheDocument();
    expect((await screen.findAllByRole('link', { name: 'AAPL' })).length).toBeGreaterThan(0);
    await waitFor(() => expect(server.requests.some(request => request.path === '/api/market')).toBe(true));
  });
});
