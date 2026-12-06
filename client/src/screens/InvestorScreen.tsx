import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError } from '@/api';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import Avatar from '@/components/Avatar';
import Change from '@/components/Change';
import ListCard from '@/components/ListCard';
import Pager from '@/components/Pager';
import NotFoundScreen from './NotFoundScreen';
import { money, whole } from '@/lib/format';

export default function InvestorScreen() {
  const { id = '' } = useParams();
  const [listPage, setListPage] = useState(1);
  const { data: p, error, loading } = useApi(() => api.getInvestor(id, listPage), [id, listPage]);

  if (error instanceof ApiError && error.isNotFound()) return <NotFoundScreen what="investor" />;
  if (error) return <p className="text-loss">{error.message}</p>;
  if (loading && !p) return <p className="text-gray-500">Loading…</p>;
  if (!p) return null;

  const isPrivate = p.totalReturn === null;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-center gap-6">
          <Avatar username={p.username} avatarUrl={p.avatarUrl} size={96} />
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{p.username}</h1>
            <p className="text-gray-500 text-sm">Rank {whole(p.rank)} {p.publishedListCount} published lists</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Total Return</p>
            {
              isPrivate ? (
                <p className="text-3xl font-bold text-gray-500">Private</p>
              ) : (
                <p className="text-xl font-bold"><Change value={p.totalReturn} /></p>
              )
            }
            <p className="text-xs text-gray-500">Simulated money, valued at closing prices</p>
          </div>
        </div>
      </Card>
      <Card title="Holdings">
        {p.holdings === null ? (
          <p className="text-gray-600">{p.username} keeps their portfolio private. Their published lists are still shown below.</p>
        ) : p.holdings.length === 0 ? (
          <p className="text-gray-600">No positions right now.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-gray-500 border-b border-gray-200">
              <tr>
                <th className="py-2 pr-3 font-normal">Symbol</th>
                <th className="py-2 pr-3 font-normal">Name</th>
                <th className="py-2 pr-3 font-normal text-right">Shares</th>
                <th className="py-2 pr-3 font-normal text-right">Price</th>
                <th className="py-2 pr-3 font-normal text-right">Day</th>
                <th className="py-2 font-normal text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {p.holdings.map(h => (
                <tr key={h.symbol} className="border-b border-gray-100 last:border-0">
                  <td className="py-2 pr-3"><Link to={`/stocks/${h.symbol}`} className="font-bold text-wolfie hover:underline">{h.symbol}</Link></td>
                  <td className="py-2 pr-3">{h.name}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{whole(h.shares)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(h.price)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums"><Change value={h.dayChange} /></td>
                  <td className="py-2 text-right tabular-nums">{money(h.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <div>
        <h2 className="text-lg font-bold mb-3">Published lists</h2>
        {p.lists.items.length === 0 ? (
          <Card><p className="text-gray-600">No published lists yet.</p></Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {p.lists.items.map(l => <ListCard key={l.id} list={l} />)}
            </div>
            <div className="flex justify-end mt-4">
              <Pager page={p.lists.page} totalPages={Math.ceil(p.lists.total / p.lists.pageSize)} onPage={setListPage} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}