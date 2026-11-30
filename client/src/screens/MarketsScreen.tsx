// Markets Screen: overview on top (2.7), Find Stocks below (2.8, 2.9).
import MarketOverview from '@/components/MarketOverview';
import FindStocks from '@/components/FindStocks';

export default function MarketsScreen() {
  return (
    <div className="flex flex-col gap-6">
      <MarketOverview />
      <FindStocks />
    </div>
  );
}