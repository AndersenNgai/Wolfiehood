import { Link } from 'react-router';
import { api } from '@/api';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import Change from '@/components/Change';
import { money } from '@/lib/format';
import { shortDate } from '@/lib/DateUtil';

export default function TrendingScreen() {
  const { data, error, loading } = useApi(() => api.getTrending(), []);
  const { data: market } = useApi(() => api.getMarketOverview(), []);

  const note = `Live ranking from all published lists${market?.latestCloseDate ? ` · prices as of ${shortDate(market.latestCloseDate)}` : ''}`;
  return (
    <>
      <ScreenTitle title="Trending Stocks" note={note} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-2">
          {loading && <p>Loading…</p>}
          {error && <p className="text-loss">{error.message}</p>}
          {data && data.length === 0 && <p>No published lists yet.</p>}
          {data && data.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-300">
                  <th className="text-left py-1.5">#</th>
                  <th className="text-left py-1.5">Symbol</th>
                  <th className="text-left py-1.5">Name</th>
                  <th className="text-right py-1.5">Score</th>
                  <th className="text-right py-1.5">Investors</th>
                  <th className="text-right py-1.5">Bullish</th>
                  <th className="text-right py-1.5">Bearish</th>
                  <th className="text-right py-1.5">Price</th>
                  <th className="text-right py-1.5">Day</th>
                </tr>
              </thead>
              <tbody>
                {data.map((t) => (
                  <tr key={t.symbol} className="border-b border-gray-100 last:border-0">
                    <td className="py-2 pr-2 text-gray-500">{t.rank}</td>
                      <td className="py-2 pr-3"><Link to={`/stocks/${t.symbol}`} className="font-bold text-wolfie hover:underline">{t.symbol}</Link></td>
                      <td className="py-2 pr-3">{t.name}</td>
                      <td className="py-2 pr-3 text-right font-bold tabular-nums">{t.score}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{t.investorCount}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-gain">{t.bullish}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-loss">{t.bearish}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{money(t.price)}</td>
                      <td className="py-2 text-right tabular-nums"><Change value={t.dayChange} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="How the score works">
          <p className="text-sm mb-3">Every investor's <b>current opinion</b> of a stock counts once: the rating from their most recent published list that includes it.</p>
          <table className="w-full text-sm mb-3">
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="py-1">Strong Buy</td>
                <td className="py-1 text-right font-semibold tabular-nums">+2</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-1">Buy</td>
                <td className="py-1 text-right font-semibold tabular-nums">+1</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-1">Hold</td>
                <td className="py-1 text-right font-semibold tabular-nums">0</td>
              </tr>
              <tr className="border-b border-gray-100">
                <td className="py-1">Sell</td>
                <td className="py-1 text-right font-semibold tabular-nums">−1</td>
              </tr>
              <tr>
                <td className="py-1">Strong Sell</td>
                <td className="py-1 text-right font-semibold tabular-nums">−2</td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm mb-2">A stock's score is the sum over all investors. The top 25 are shown.</p>
          <p className="text-sm text-gray-600"><span className="text-gain font-semibold">Bullish</span> counts Buy and Strong Buy; <span className="text-loss font-semibold">bearish</span> counts Sell and Strong Sell.</p>
        </Card>
      </div>
    </>
  );
}