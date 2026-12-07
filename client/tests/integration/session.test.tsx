import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makeMarketOverview, makePortfolio, makeTrades, makeUser } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('session lifecycle', () => {
  it('uses the same login error for unknown email and wrong password, then logs out', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    server.respond('GET', '/api/market', makeMarketOverview());
    server.respond('GET', '/api/stocks', { stocks: [], stockCount: 0, page: 1, totalPages: 1 });
    server.respond('GET', '/api/portfolio', makePortfolio());
    server.respond('GET', '/api/trades', makeTrades());
    const { router } = renderApp({ path: '/markets', server });
    await screen.findByRole('heading', { name: 'Find Stocks' });

    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Log In' }));
    await user.type(screen.getByLabelText('Email'), 'missing@example.test');
    await user.type(screen.getByLabelText('Password'), 'incorrect-password');
    await user.click(screen.getByRole('button', { name: 'Log In' }));
    const firstError = await screen.findByRole('alert');
    const message = firstError.textContent;

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'joe@shmo.com');
    await user.click(screen.getByRole('button', { name: 'Log In' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message ?? '');

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), '12345678');
    await user.click(screen.getByRole('button', { name: 'Log In' }));
    expect(await screen.findByRole('heading', { name: 'My Portfolio' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Log Out' }));
    expect(await screen.findByRole('heading', { name: 'Wolfiehood' })).toBeInTheDocument();
    await screen.findByRole('link', { name: 'Continue as Guest' });
    expect(screen.queryByRole('link', { name: 'My Portfolio' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/markets');
    await router.navigate(1);
    expect(router.state.location.pathname).toBe('/');
    expect(server.requests.some(request => request.method === 'POST' && request.path === '/api/auth/logout')).toBe(true);
  });

  it('hydrates a previously authenticated session from the current-user endpoint', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    const account = makeUser();
    server.authenticate(account);
    server.respond('GET', '/api/portfolio', makePortfolio());
    server.respond('GET', '/api/trades', makeTrades());
    renderApp({ path: '/portfolio', server });

    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(await screen.findByRole('menu')).toHaveTextContent('Jane Doe');
    expect(server.requests.some(request => request.path === '/api/users/me')).toBe(true);
  });
});
