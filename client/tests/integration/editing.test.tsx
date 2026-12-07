import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makePortfolio, makeTrades, makeUser } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('editing behavior', () => {
  it('discards unsaved account changes when Cancel is chosen', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    const account = makeUser();
    server.respond('GET', '/api/portfolio', makePortfolio());
    server.respond('GET', '/api/trades', makeTrades());
    renderApp({ path: '/account', user: account, server });

    await user.clear(await screen.findByLabelText('User name'));
    await user.type(screen.getByLabelText('User name'), 'Unsaved name');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await screen.findByRole('heading', { name: 'My Portfolio' })).toBeInTheDocument();
    expect(server.requests.some(request => request.method === 'PUT' && request.path === '/api/users/me')).toBe(false);
  });

  it('returns a current-password error from the account service', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    const account = makeUser();
    server.authenticate(account, 'right-password');
    renderApp({ path: '/account', user: account, server });

    await user.type(await screen.findByLabelText('Current password'), 'wrong-password');
    await user.type(screen.getByLabelText('New password'), 'new-valid-password');
    await user.type(screen.getByLabelText('Confirm new password'), 'new-valid-password');
    await user.click(screen.getByRole('button', { name: 'Complete' }));

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument();
  });
});
