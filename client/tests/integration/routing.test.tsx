import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makeFindStock, makeMarketOverview } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('application routing', () => {
  it('protects private routes and renders a not-found page for unknown paths', async () => {
    const server = createFakeServer();
    const protectedView = renderApp({ path: '/portfolio', server });
    expect(await screen.findByRole('heading', { name: 'Log In' })).toBeInTheDocument();
    protectedView.unmount();

    const missing = renderApp({ path: '/this-route-does-not-exist', server });
    expect(await screen.findByText(/not found/i)).toBeInTheDocument();
    missing.unmount();
  });

  it('keeps the active navigation item in sync as the guest moves between screens', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    server.respond('GET', '/api/market', makeMarketOverview());
    server.respond('GET', '/api/stocks', {
      stocks: [makeFindStock()],
      stockCount: 1,
      page: 1,
      totalPages: 1,
    });
    renderApp({ path: '/markets', server });

    const markets = screen.getByRole('link', { name: 'Markets' });
    expect(await screen.findByRole('heading', { name: 'Find Stocks' })).toBeInTheDocument();
    expect(markets).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('link', { name: 'Trending' }));
    expect(screen.getByRole('link', { name: 'Trending' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('link', { name: 'Markets' }));
    expect(markets).toHaveAttribute('aria-current', 'page');
  });
});
