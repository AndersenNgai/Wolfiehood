// 2.7 View Market Overview
import { api } from '@/api';
import type { MarketIndexSummaryDTO } from '@/types';
import { useApi } from './useApi';
import { Card, ScreenTitle } from './Layout';
import StockTable from './StockTable';
import Change from './Change';
import { shortDate } from '@/lib/DateUtil';

export default function MarketOverview() {
  const { data, error, loading } = useApi(() => api.getMarketOverview(), []);

  if (loading) return <ScreenTitle title="Markets" note="Loading…" />;
  if (error) return <><ScreenTitle title="Markets" /><p className="text-loss">{error.message}</p></>;
  if (!data) return null;
  if (!data.latestCloseDate) {
    return <><ScreenTitle title="Markets" /><Card><p className="text-gray-600">No prices have been imported yet.</p></Card></>;
  }

  const indexes: [string, MarketIndexSummaryDTO][] = [['S&P 500', data.sp500], ['Dow 30', data.dow], ['NASDAQ', data.nasdaq]];

  return (
    <>
      <ScreenTitle title="Markets" note={`Closing prices for ${shortDate(data.latestCloseDate)}`} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {indexes.map(([name, x]) => (
          <Card key={name}>
            <p className="font-semibold">{name}</p>
            <p className="text-3xl font-bold my-1"><Change value={x.dayChangePercent} /></p>
            <p className="text-sm">{x.upCount} up, {x.downCount} down today</p>
            <p className="text-xs text-gray-500 mt-1">Equal-weight average of {x.memberCount} members.</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        <Card title="Sectors today">
          <ul className="text-sm">
            {data.sectors.map(s => (
              <li key={s.name} className="flex justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span>{s.name} <span className="text-gray-400">({s.sp500Count})</span></span>
                <Change value={s.dayChangePercent} />
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex flex-col gap-4">
          <Card title="Top gainers"><StockTable stocks={data.topGainers} showName={false} showVolume={false} /></Card>
          <Card title="Top losers"><StockTable stocks={data.topLosers} showName={false} showVolume={false} /></Card>
        </div>
        <Card title="Most active"><StockTable stocks={data.mostActive} showName={false} showVolume={false} /></Card>
      </div>
    </>
  );
}