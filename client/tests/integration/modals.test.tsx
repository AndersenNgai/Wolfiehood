import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmModal from '../../src/components/ConfirmModal';
import TradeModal from '../../src/components/TradeModal';
import { createFakeServer } from '../helpers/fakeServer';

describe('modal interactions', () => {
  it('blocks invalid share counts and submits a valid trade through the API client', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    const onDone = vi.fn();
    const onClose = vi.fn();
    server.respond('POST', '/api/trades', {
      id: 'trade-1',
      date: '2026-01-01',
      action: 'BUY',
      symbol: 'AAPL',
      shares: 2,
      price: 150,
      total: 300,
    });
    render(
      <TradeModal symbol="AAPL" name="Apple Inc." price={150} cash={1000} sharesHeld={0}
        onDone={onDone} onClose={onClose} />,
    );

    await user.type(screen.getByLabelText('Shares'), '1.5');
    expect(screen.getByRole('button', { name: 'Place Order' })).toBeDisabled();
    await user.clear(screen.getByLabelText('Shares'));
    await user.type(screen.getByLabelText('Shares'), '2');
    await user.click(screen.getByRole('button', { name: 'Place Order' }));

    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ symbol: 'AAPL', shares: 2 }));
    expect(server.requests.find(request => request.path === '/api/trades')?.body).toEqual({
      symbol: 'AAPL',
      action: 'BUY',
      shares: 2,
    });
  });

  it('supports cancelling a confirmation without invoking its action', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmModal title="Delete List?" message="This cannot be undone."
        onConfirm={onConfirm} onCancel={onCancel} />,
    );

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
