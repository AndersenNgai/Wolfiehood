import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api';
import type { HoldingDTO, TradeAction, TradeTransactionDTO } from '@/types';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import Change from '@/components/Change';
import Pager from '@/components/Pager';
import TradeModal from '@/components/TradeModal';
import ConfirmModal from '@/components/ConfirmModal';
import { changeColor, money, whole } from '@/lib/format';
import { shortDate } from '@/lib/DateUtil';
import { STARTING_CASH } from '@/lib/TradeRules';

export default function PortfolioScreen() {
  const { data: p, error, loading, reload } = useApi(() => api.getPortfolio(), []);
  const [tradePage, setTradePage] = useState(1);
  const { data: history, reload: reloadHistory } = useApi(() => api.getTrades(tradePage), [tradePage]);

  const [trading, setTrading] = useState<{ holding: HoldingDTO; side: TradeAction } | null>(null);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (error) return <p className="text-loss">{error.message}</p>;
  if (loading && !p) return <p className="text-gray-500">Loading…</p>;
  if (!p) return null;

  function refreshAll() {
    reload();
    if (tradePage === 1) reloadHistory(); else setTradePage(1); 
  }

  function onTraded(t: TradeTransactionDTO) {
    setTrading(null);
    setMessage(`${t.action === 'BUY' ? 'Bought' : 'Sold'} ${t.shares} ${t.symbol} at ${money(t.price)} (total ${money(t.total)}).`);
    refreshAll();
  }

  async function startOver() {
    await api.resetPortfolio();
    setConfirmStartOver(false);
    setMessage(`Your portfolio was reset to ${money(STARTING_CASH)} in cash.`);
    refreshAll();
  }

  const gain = (h: HoldingDTO) => (h.value === null ? null : h.value - h.shares * h.avgCost);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl">My Portfolio</h1>
        <p className="text-sm text-gray-500">
          Simulated money, valued at the close on {shortDate(p.asOfDate)}.{' '}
          <button onClick={() => setConfirmStartOver(true)} className="text-wolfie font-semibold hover:underline">Start over</button>
        </p>
      </div>

      {message && <p role="status" className="p-3 rounded bg-green-50 text-gain">{message}</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <p className="text-sm text-gray-500">Equity</p>
          <p className="text-3xl font-bold tabular-nums">{money(p.equity)}</p>
          <p className="text-sm"><Change value={p.totalReturnPercent} /> since {money(STARTING_CASH)}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Cash</p>
          <p className="text-3xl font-bold tabular-nums">{money(p.cash)}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Holdings</p>
          <p className="text-3xl font-bold tabular-nums">{money(p.holdingsValue)}</p>
          <p className="text-sm text-gray-500">{p.holdings.length} positions</p>
        </Card>
      </div>

      <Card title="Positions">
        {p.holdings.length === 0 ? (
          <p className="text-gray-600">No positions yet. Find a stock on <Link to="/markets" className="text-wolfie font-semibold hover:underline">Markets</Link> to buy.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-2 pr-3 font-normal">Symbol</th>
                <th className="py-2 pr-3 font-normal text-right">Shares</th>
                <th className="py-2 pr-3 font-normal text-right">Avg cost</th>
                <th className="py-2 pr-3 font-normal text-right">Price</th>
                <th className="py-2 pr-3 font-normal text-right">Day</th>
                <th className="py-2 pr-3 font-normal text-right">Value</th>
                <th className="py-2 pr-3 font-normal text-right">Gain</th>
                <th className="py-2 font-normal"></th>
              </tr>
            </thead>
            <tbody>
              {p.holdings.map(h => (
                <tr key={h.symbol} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 pr-3"><Link to={`/stocks/${h.symbol}`} className="font-bold text-wolfie hover:underline">{h.symbol}</Link></td>
                  <td className="py-2 pr-3 text-right tabular-nums">{whole(h.shares)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(h.avgCost)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(h.price)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums"><Change value={h.dayChangePercent} /></td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(h.value)}</td>
                  <td className={`py-2 pr-3 text-right tabular-nums ${changeColor(gain(h))}`}>
                    {money(gain(h))} <span className="text-xs">(<Change value={h.gainPercent} />)</span>
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <button onClick={() => setTrading({ holding: h, side: 'BUY' })} disabled={h.price === null}
                      className="px-2 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 mr-1 disabled:opacity-40">Buy</button>
                    <button onClick={() => setTrading({ holding: h, side: 'SELL' })} disabled={h.price === null}
                      className="px-2 py-1 rounded bg-wolfie text-white hover:bg-wolfie-dark disabled:opacity-40">Sell</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Trade history">
        {!history || history.trades.length === 0 ? (
          <p className="text-gray-600">No trades yet.</p>
        ) : (
          <>
            <table className="w-full text-left text-sm">
              <thead className="text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="py-2 pr-3 font-normal">Date</th>
                  <th className="py-2 pr-3 font-normal">Side</th>
                  <th className="py-2 pr-3 font-normal">Symbol</th>
                  <th className="py-2 pr-3 font-normal text-right">Shares</th>
                  <th className="py-2 pr-3 font-normal text-right">Price</th>
                  <th className="py-2 font-normal text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {history.trades.map(t => (
                  <tr key={t.id} className="border-b border-gray-100 last:border-0">
                    <td className="py-2 pr-3">{shortDate(t.date)}</td>
                    <td className={`py-2 pr-3 font-semibold ${t.action === 'BUY' ? 'text-gain' : 'text-loss'}`}>{t.action === 'BUY' ? 'Buy' : 'Sell'}</td>
                    <td className="py-2 pr-3"><Link to={`/stocks/${t.symbol}`} className="font-bold text-wolfie hover:underline">{t.symbol}</Link></td>
                    <td className="py-2 pr-3 text-right tabular-nums">{whole(t.shares)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{money(t.price)}</td>
                    <td className="py-2 text-right tabular-nums">{money(t.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end mt-4">
              <Pager page={history.page} totalPages={history.totalPages} onPage={setTradePage} />
            </div>
          </>
        )}
      </Card>

      {trading && trading.holding.price !== null && (
        <TradeModal symbol={trading.holding.symbol} name={trading.holding.symbol} price={trading.holding.price}
          cash={p.cash} sharesHeld={trading.holding.shares} initialSide={trading.side}
          onDone={onTraded} onClose={() => setTrading(null)} />
      )}
      {confirmStartOver && (
        <ConfirmModal title="Start Over?" confirmLabel="Start Over"
          message={<>Reset your portfolio to <b>{money(STARTING_CASH)}</b> in cash? All positions and trade history will be removed. Your lists and comments are kept. This cannot be undone.</>}
          onConfirm={startOver} onCancel={() => setConfirmStartOver(false)} />
      )}
    </div>
  );
}