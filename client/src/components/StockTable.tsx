// The table of stocks used on the Markets Screen (search results, gainers, losers, most active).
// Clicking a symbol opens that stock's Stock Screen (2.8).
import { Link } from 'react-router';
import { compact, money } from '@/lib/format';
import Change from './Change';

export interface StockRow {
  symbol: string;
  name?: string;
  price: number | null;
  dayChangePercent: number | null;
  volume?: number | null;
}

interface Props {
  stocks: StockRow[];
  showName?: boolean;
  showVolume?: boolean;
}

export default function StockTable({ stocks, showName = true, showVolume = true }: Props) {
  if (stocks.length === 0) return <p className="text-gray-500 py-4">No stocks match.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-gray-500 border-b border-gray-200">
        <tr>
          <th className="py-2 pr-3 font-normal">Symbol</th>
          {showName && <th className="py-2 pr-3 font-normal">Name</th>}
          <th className="py-2 pr-3 font-normal text-right">Price</th>
          <th className="py-2 pr-3 font-normal text-right">Day</th>
          {showVolume && <th className="py-2 font-normal text-right">Volume</th>}
        </tr>
      </thead>
      <tbody>
        {stocks.map(s => (
          <tr key={s.symbol} className="border-b border-gray-100 last:border-0">
            <td className="py-2 pr-3"><Link to={`/stocks/${s.symbol}`} className="font-bold text-wolfie hover:underline">{s.symbol}</Link></td>
            {showName && <td className="py-2 pr-3">{s.name}</td>}
            <td className="py-2 pr-3 text-right tabular-nums">{money(s.price)}</td>
            <td className="py-2 pr-3 text-right tabular-nums"><Change value={s.dayChangePercent} /></td>
            {showVolume && <td className="py-2 text-right tabular-nums">{compact(s.volume)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}