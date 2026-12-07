import { useState, type FormEvent } from 'react';
import { api } from '@/api';
import type { TradeAction, TradeTransactionDTO } from '@/types';
import Modal from './Modal';
import { PrimaryButton, SecondaryButton } from './Field';
import { money } from '@/lib/format';
import * as Rules from '@/lib/TradeRules';

interface Props {
  symbol: string;
  name: string;
  price: number;
  cash: number;
  sharesHeld: number;
  initialSide?: TradeAction;
  onDone(trade: TradeTransactionDTO): void;
  onClose(): void;
}


export default function TradeModal({ symbol, name, price, cash, sharesHeld, initialSide = 'BUY', onDone, onClose }: Props) {
  const [side, setSide] = useState<TradeAction>(initialSide);
  const [shares, setShares] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const n = Number(shares);
  const total = Rules.estimateTotal(n, price);
  const problem = shares === '' ? null
    : Rules.validateShares(n) ?? (side === 'BUY' ? Rules.checkBuy(cash, total) : Rules.checkSell(sharesHeld, n));
  const ready = shares !== '' && problem === null;

  async function place(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setServerError(null);
    try {
      const trade = await api.trade(symbol, side, n);
      onDone(trade);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'The order was refused.');
      setBusy(false);
    }
  }

  const sideBtn = (s: TradeAction) =>
    `flex-1 py-2 font-semibold ${side === s ? 'bg-wolfie text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`;

  return (
    <Modal title={`Trade ${symbol}`} onClose={onClose}>
      <form onSubmit={place} noValidate>
        <p className="mb-4">{name}: latest close <b>{money(price)}</b></p>

        <div className="flex rounded border border-gray-300 overflow-hidden mb-4" role="group" aria-label="Buy or sell">
          <button type="button" className={sideBtn('BUY')} aria-pressed={side === 'BUY'} onClick={() => setSide('BUY')}>Buy</button>
          <button type="button" className={sideBtn('SELL')} aria-pressed={side === 'SELL'} onClick={() => setSide('SELL')}>Sell</button>
        </div>

        <label htmlFor="trade-shares" className="block text-sm font-semibold mb-1">Shares</label>
        <input id="trade-shares" type="number" min="1" step="1" inputMode="numeric" autoFocus value={shares}
          onChange={e => { setShares(e.target.value); setServerError(null); }}
          className={`w-full rounded border px-3 py-2 ${problem ? 'border-loss bg-red-50' : 'border-gray-300'}`} />

        <div className="mt-3 text-sm min-h-10">
          {problem
            ? <p className="text-loss">{problem}</p>
            : <p>Estimated total: <b>{money(shares === '' ? 0 : total)}</b></p>}
          <p className="text-gray-500">Cash {money(cash)} · you own {sharesHeld} shares</p>
        </div>

        {serverError && <p role="alert" className="mt-2 text-loss">{serverError}</p>}

        <div className="flex justify-end gap-3 mt-5">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={!ready || busy}>{busy ? 'Placing…' : 'Place Order'}</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}