// The table of stocks used on the Markets Screen (search results, gainers, losers, most active).
// Clicking a symbol opens that stock's Stock Screen (2.8).
import { Link } from 'react-router';
import type { StockDTO } from '@/types';
import { compact, money } from '@/lib/format';
import Change from './Change';

export default function StockTable({ stocks, showVolume = true }: { stocks: StockDTO[]; showVolume?: boolean }) {
  if (stocks.length === 0) return <p className="text-gray-500">No stocks match.</p>;
  return (
    <table className="w-full text-left">
      <thead className="border-b border-gray-300 text-gray-600">
        <tr>
          <th className="py-2 pr-4 font-normal">Symbol</th>
          <th className="py-2 pr-4 font-normal">Name</th>
          <th className="py-2 pr-4 font-normal text-right">Price</th>
          <th className="py-2 pr-4 font-normal text-right">Day</th>
          {showVolume && <th className="py-2 font-normal text-right">Volume</th>}
        </tr>
      </thead>
      <tbody>
        {stocks.map(s => (
          <tr key={s.symbol} className="border-b border-gray-200">
            <td className="py-2 pr-4"><Link to={`/stocks/${s.symbol}`} className="font-bold text-wolfie hover:underline">{s.symbol}</Link></td>
            <td className="py-2 pr-4">{s.name}</td>
            <td className="py-2 pr-4 text-right">{money(s.price)}</td>
            <td className="py-2 pr-4 text-right"><Change value={s.dayChange} /></td>
            {showVolume && <td className="py-2 text-right">{compact(s.volume)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}