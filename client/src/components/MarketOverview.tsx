// 2.7 View Market Overview
import { api } from '@/api';
import { useApi } from './useApi';
import { Card, ScreenTitle } from './Layout';
import StockTable from './StockTable';
import Change from './Change';
import { shortDate } from '@/lib/DateUtil';

export default function MarketOverview() {
  // TODO 1: load the overview with useApi(() => api.getMarketOverview(), [])

  // TODO 2: loading -> "Loading…"   error -> message in red
  //         data.asOfDate === null -> "No prices have been imported yet."

  // TODO 3: ScreenTitle "Markets" with note "Prices as of " + shortDate(asOfDate)
  // TODO 4: 3 index cards (name, <Change/>, "N up · M down") + the "equal-weight average" note
  // TODO 5: Sectors card
  // TODO 6: Top gainers / Top losers / Most active  (3 StockTables)

  return <ScreenTitle title="Markets" note="TODO" />;
}