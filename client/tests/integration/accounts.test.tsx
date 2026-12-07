import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeServer } from '../helpers/fakeServer';
import { makePortfolio, makeTrades, makeUser } from '../helpers/fixtures';
import { renderApp } from '../helpers/harness';

describe('account flows', () => {
  it('validates registration and returns to login without automatically signing in', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    renderApp({ path: '/register', server });

    const submit = screen.getByRole('button', { name: 'Create Account' });
    await user.type(screen.getByLabelText('Email'), 'new@example.test');
    await user.type(screen.getByLabelText('User name'), 'New User');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.type(screen.getByLabelText('Confirm password'), 'short');
    expect(submit).toBeDisabled();

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'valid-password');
    await user.type(screen.getByLabelText('Confirm password'), 'different-password');
    expect(submit).toBeDisabled();
    await user.clear(screen.getByLabelText('Confirm password'));
    await user.type(screen.getByLabelText('Confirm password'), 'valid-password');

    await user.upload(
      screen.getByLabelText('Avatar image'),
      new File([new Uint8Array(1024 * 1024 + 1)], 'too-large.png', { type: 'image/png' }),
    );
    expect(submit).toBeDisabled();
    await user.upload(
      screen.getByLabelText('Avatar image'),
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    );
    await user.click(submit);

    expect(await screen.findByText('Account created. Log in to start.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Log In' })).toBeInTheDocument();
    expect(server.requests.filter(request => request.path === '/api/auth/login')).toHaveLength(0);
    expect(server.users.has('new@example.test')).toBe(true);
  });

  it('reports an existing email instead of creating a second account', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    server.addUser(makeUser({ email: 'taken@example.test' }), 'password');
    renderApp({ path: '/register', server });

    await user.type(screen.getByLabelText('Email'), 'taken@example.test');
    await user.type(screen.getByLabelText('User name'), 'Another User');
    await user.type(screen.getByLabelText('Password'), 'valid-password');
    await user.type(screen.getByLabelText('Confirm password'), 'valid-password');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument();
  });

  it('saves account changes and navigates back to the requested screen', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    const account = makeUser();
    server.authenticate(account, 'old-password');
    server.respond('GET', '/api/portfolio', makePortfolio());
    server.respond('GET', '/api/trades', makeTrades());
    renderApp({ path: '/account', user: account, server });

    await user.clear(await screen.findByLabelText('User name'));
    await user.type(screen.getByLabelText('User name'), 'Jane Updated');
    await user.click(screen.getByRole('button', { name: 'Complete' }));

    expect(await screen.findByRole('heading', { name: 'My Portfolio' })).toBeInTheDocument();
    expect(server.requests.some(request => request.method === 'PUT' && request.path === '/api/users/me')).toBe(true);
  });
});
