import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError } from '@/api';
import type { TradeTransactionDTO } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import Change from '@/components/Change';
import TradeModal from '@/components/TradeModal';
import AddToListModal from '@/components/AddToListModal';
import CommentSection from '@/components/CommentSection';
import NotFoundScreen from './NotFoundScreen';
import { compact, money } from '@/lib/format';
import { shortDate } from '@/lib/DateUtil';

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-1.5">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-semibold tabular-nums">{children}</p>
    </div>
  );
}

export default function StockScreen() {
  const { symbol = '' } = useParams();
  const { user } = useAuth();
  const { data: s, error, loading, reload } = useApi(() => api.getStock(symbol), [symbol]);
  const { data: portfolio, reload: reloadPortfolio } = useApi(() => (user ? api.getPortfolio() : Promise.resolve(null)), [user?.id]);

  const [open, setOpen] = useState<'trade' | 'add' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (error instanceof ApiError && error.isNotFound()) return <NotFoundScreen what="stock" />;
  if (error) return <p className="text-loss">{error.message}</p>;
  if (loading && !s) return <p className="text-gray-500">Loading…</p>;
  if (!s) return null;

  const indexes = [s.isSP500 && 'S&P 500', s.isDow && 'Dow 30', s.isNasdaq && 'NASDAQ'].filter(Boolean).join(' · ');
  const noFundamentals = [s.revenue, s.netIncome, s.eps, s.totalAssets, s.liabilities, s.equity].every(x => x === null);
  const held = portfolio?.holdings.find(p => p.symbol === s.symbol)?.shares ?? 0;

  const ratingRows: [string, number][] = [
    ['Strong Buy', s.strongBuyCount], ['Buy', s.buyCount], ['Hold', s.holdCount], ['Sell', s.sellCount], ['Strong Sell', s.strongSellCount],
  ];

  function onTraded(t: TradeTransactionDTO) {
    setOpen(null);
    setMessage(`${t.action === 'BUY' ? 'Bought' : 'Sold'} ${t.shares} ${t.symbol} at ${money(t.price)} (total ${money(t.total)}).`);
    reloadPortfolio();
    reload();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl"><span className="font-bold">{s.symbol}</span> <span className="text-gray-700">{s.name}</span></h1>
          <p className="text-gray-500 mt-1">{[s.exchange, s.sector, indexes].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-3xl font-bold tabular-nums">{money(s.price)}</p>
            <p className="tabular-nums"><Change value={s.dayChangePercent} /> today</p>
          </div>
          {user && (
            <div className="flex gap-2">
              <button onClick={() => setOpen('trade')} disabled={s.price === null}
                className="px-4 py-2 rounded bg-wolfie text-white font-semibold hover:bg-wolfie-dark disabled:opacity-40">Trade</button>
              <button onClick={() => setOpen('add')}
                className="px-4 py-2 rounded border border-gray-300 bg-white font-semibold hover:bg-gray-50">Add to List</button>
            </div>
          )}
        </div>
      </div>

      {message && <p role="status" className="p-3 rounded bg-green-50 text-gain">{message}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="flex flex-col gap-6">
          <Card title="Statistics">
            <div className="grid grid-cols-2 gap-x-6">
              <Stat label="Open">{money(s.openPrice)}</Stat>
              <Stat label="Volume">{compact(s.volume)}</Stat>
              <Stat label="Day high">{money(s.dayHighPrice)}</Stat>
              <Stat label="Average volume">{compact(s.averageVolume)}</Stat>
              <Stat label="Day low">{money(s.dayLowPrice)}</Stat>
              <Stat label="Market cap">{s.marketCap === null ? '—' : `$${compact(s.marketCap)}`}</Stat>
              <Stat label="52-week high">{money(s.week52high)}</Stat>
              <Stat label="P/E ratio">{s.PERatio === null ? '—' : s.PERatio.toFixed(2)}</Stat>
              <Stat label="52-week low">{money(s.week52low)}</Stat>
            </div>
            <p className="text-xs text-gray-500 mt-2">As of {shortDate(s.date)}</p>
          </Card>

          <Card title="Returns">
            <div className="grid grid-cols-5 gap-2 text-center">
              <Stat label="1W"><Change value={s['1W']} /></Stat>
              <Stat label="1M"><Change value={s['1M']} /></Stat>
              <Stat label="3M"><Change value={s['3M']} /></Stat>
              <Stat label="6M"><Change value={s['6M']} /></Stat>
              <Stat label="1Y"><Change value={s['1Y']} /></Stat>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Fundamentals">
            {noFundamentals ? (
              <p className="text-gray-600">No fundamentals for this security.</p>
            ) : (
              <div className="grid grid-cols-2 gap-x-6">
                <Stat label="Revenue">{s.revenue === null ? '—' : `$${compact(s.revenue)}`}</Stat>
                <Stat label="Total assets">{s.totalAssets === null ? '—' : `$${compact(s.totalAssets)}`}</Stat>
                <Stat label="Net income">{s.netIncome === null ? '—' : `$${compact(s.netIncome)}`}</Stat>
                <Stat label="Liabilities">{s.liabilities === null ? '—' : `$${compact(s.liabilities)}`}</Stat>
                <Stat label="EPS">{money(s.eps)}</Stat>
                <Stat label="Equity">{s.equity === null ? '—' : `$${compact(s.equity)}`}</Stat>
              </div>
            )}
          </Card>

          <Card title={`What ${s.ratingsCount} lists say`}>
            {s.ratingsCount === 0 ? (
              <p className="text-gray-600">No published list rates {s.symbol} yet.</p>
            ) : (
              <>
                {ratingRows.map(([label, count]) => (
                  <div key={label} className="flex items-center gap-3 py-1 text-sm">
                    <span className="w-24">{label}</span>
                    <div className="flex-1 h-3 bg-gray-100 rounded">
                      <div className="h-3 bg-wolfie rounded" style={{ width: `${(count / s.ratingsCount) * 100}%` }} />
                    </div>
                    <span className="w-6 text-right tabular-nums">{count}</span>
                  </div>
                ))}
                <p className="text-sm mt-3">Average target price: <b>{money(s.averageTargetPrice)}</b></p>
              </>
            )}
            <Link to={`/lists?symbol=${s.symbol}`} className="inline-block mt-3 text-wolfie font-semibold hover:underline">
              See the lists that include {s.symbol} →
            </Link>
          </Card>
        </div>
      </div>

      <CommentSection target={{ targetType: 'STOCK', targetId: s.symbol }} />

      {open === 'trade' && s.price !== null && (
        <TradeModal symbol={s.symbol} name={s.name} price={s.price} cash={portfolio?.cash ?? 0} sharesHeld={held}
          onDone={onTraded} onClose={() => setOpen(null)} />
      )}
      {open === 'add' && <AddToListModal symbol={s.symbol} name={s.name} onClose={() => setOpen(null)} />}
    </div>
  );
}