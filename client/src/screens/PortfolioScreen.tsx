import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api';
import type { HoldingDTO, Side, TradeTransactionDTO } from '@/types';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import Change from '@/components/Change';
import Pager from '@/components/Pager';
import TradeModal from '@/components/TradeModal';
import ConfirmModal from '@/components/ConfirmModal';
import { changeColor, money, whole } from '@/lib/format';
import { dateTime, shortDate } from '@/lib/DateUtil';
import { STARTING_CASH } from '@/lib/TradeRules';


export default function PortfolioScreen() {
  const [tradePage, setTradePage] = useState(1);
  const { data: p, error, loading, reload } = useApi(() => api.getPortfolio(), []);
  const { data: history, reload: reloadHistory } = useApi(() => api.getTradeHistory(tradePage), [tradePage]);

  const [trading, setTrading] = useState<{ position: HoldingDTO; side: Side } | null>(null);
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (error) return <p className="text-loss">{error.message}</p>;
  if (loading && !p) return <p className="text-gray-500">Loading…</p>;
  if (!p) return null;

  function onTraded(t: TradeTransactionDTO) {
    setTrading(null);
    setMessage(`${t.action === 'BUY' ? 'Bought' : 'Sold'} ${t.shares} ${t.symbol} at ${money(t.price)} (total ${money(t.total)}).`);
    setTradePage(1);
    reload();
    reloadHistory();
  }

  async function startOver() {
    await api.resetPortfolio();
    setConfirmStartOver(false);
    setMessage(`Your portfolio was reset to ${money(STARTING_CASH)} in cash.`);
    setTradePage(1);
    reload();
    reloadHistory();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl">My Portfolio</h1>
        <p className="text-sm text-gray-500">
          Simulated money, valued at the close on {p.asOfDate ? shortDate(p.asOfDate) : '—'}.{' '}
          <button onClick={() => setConfirmStartOver(true)} className="text-wolfie font-semibold hover:underline">Start over</button>
        </p>
      </div>

      {message && <p role="status" className="p-3 rounded bg-green-50 text-gain">{message}</p>}

      {/* summary cards */}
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
                <th className="py-2 pr-3 font-normal">Name</th>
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
              {p.holdings.map(pos => (
                <tr key={pos.symbol} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 pr-3"><Link to={`/stocks/${pos.symbol}`} className="font-bold text-wolfie hover:underline">{pos.symbol}</Link></td>
                  <td className="py-2 pr-3 text-right tabular-nums">{whole(pos.shares)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(pos.avgCost)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(pos.price)}</td>
                <td className="py-2 pr-3 text-right tabular-nums"><Change value={pos.dayChangePercent} /></td>
                <td className="py-2 pr-3 text-right tabular-nums">{money(pos.value)}</td>
                <td className={`py-2 pr-3 text-right tabular-nums ${changeColor(pos.gainPercent)}`}>
                  <Change value={pos.gainPercent} />
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <button disabled={pos.price === null} onClick={() => setTrading({ position: pos, side: 'BUY' })}
                      className="px-2 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 mr-1">Buy</button>
                    <button disabled={pos.price === null} onClick={() => setTrading({ position: pos, side: 'SELL' })}
                      className="px-2 py-1 rounded bg-wolfie text-white hover:bg-wolfie-dark">Sell</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Trade history">
        {history?.trades.length === 0 ? (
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
                {history?.trades.map(t => (
                  <tr key={t.id} className="border-b border-gray-100 last:border-0">
                    <td className="py-2 pr-3">{dateTime(t.date)}</td>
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
              <Pager page={history?.page ?? 1} totalPages={history?.totalPages ?? 0} onPage={setTradePage} />
            </div>
          </>
        )}
      </Card>

      {trading && (
        <TradeModal symbol={trading.position.symbol} name={trading.position.symbol} price={trading.position.price ?? 0}
          cash={p.cash} sharesHeld={trading.position.shares} initialSide={trading.side}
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