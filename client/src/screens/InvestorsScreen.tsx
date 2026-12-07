import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '@/api';
import type { InvestorQuery } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import Avatar from '@/components/Avatar';
import Change from '@/components/Change';
import Pager from '@/components/Pager';
import SortSelect from '@/components/SortSelect';
import { PrimaryButton, SecondaryButton } from '@/components/Field';
import { INVESTOR_SORTS } from '@/lib/constants';

const PAGE_SIZE = 25;

export default function InvestorsScreen() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();

  const query: InvestorQuery = {
    username: params.get('text') ?? undefined,
    sort: params.get('sort') ?? 'totalreturnhilo',
    page: Number(params.get('page') ?? 1),
  };
  const { data, error, loading } = useApi(() => api.findInvestors(query), [params.toString()]);
  const rankShown = query.sort === 'totalreturnhilo';

  const [text, setText] = useState(params.get('text') ?? '');
  useEffect(() => { setText(params.get('text') ?? ''); }, [params]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (text.trim()) next.set('text', text.trim());
    if (params.get('sort')) next.set('sort', params.get('sort')!);
    setParams(next);
  }
  function onSort(value: string) {
    const next = new URLSearchParams(params);
    next.set('sort', value);
    next.delete('page');
    setParams(next);
  }
  function onPage(n: number) {
    const next = new URLSearchParams(params);
    next.set('page', String(n));
    setParams(next);
  }
  return (
    <>
    <ScreenTitle title="Investors" note="Ranked by total return on simulated money" />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <form onSubmit={onSearch} className="flex items-center gap-2">
            <input className="border border-gray-300 rounded px-2 py-1.5 text-sm w-64" placeholder="User name" aria-label="Search by user name"
              value={text} onChange={e => setText(e.target.value)} />
            <PrimaryButton type="submit" className="py-1.5">Search</PrimaryButton>
            <SecondaryButton onClick={() => setParams({})} className="py-1.5">Clear</SecondaryButton>
          </form>
          <SortSelect options={INVESTOR_SORTS} value={query.sort!} onChange={onSort} />
        </div>
        {error && <p className="text-loss">{error.message}</p>}
        {data && data.investors.length === 0 && <p className="text-gray-600 py-4">No investors match.</p>}
        {data && data.investors.length > 0 && (
          <div className={loading ? 'opacity-50' : ''}>
            <table className="w-full text-left text-sm">
              <thead className="text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="py-2 pr-3 font-normal w-16">Rank</th>
                  <th className="py-2 pr-3 font-normal">Investor</th>
                  <th className="py-2 pr-3 font-normal text-right">Total return</th>
                  <th className="py-2 font-normal text-right">Published lists</th>
                </tr>
              </thead>
              <tbody>
                {data.investors.map((i, k) => (
                  <tr key={i.id} className={`border-b border-gray-100 last:border-0 ${i.id === user?.id ? 'bg-red-50' : ''}`}>
                    <td className="py-2 pr-3 text-gray-500">{rankShown && i.totalReturnPercent !== null ? (data.page - 1) * PAGE_SIZE + k + 1 : '—'}</td>
                    <td className="py-2 pr-3">
                      <Link to={`/investors/${i.id}`} className="inline-flex items-center gap-2 font-semibold hover:underline">
                        <Avatar username={i.username} avatarUrl={i.avatarUrl} size={28} />
                        {i.username}{i.id === user?.id && <span className="text-gray-500 font-normal">(you)</span>}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {i.totalReturnPercent === null ? <span className="text-gray-500">Private</span> : <Change value={i.totalReturnPercent} />}
                    </td>
                    <td className="py-2 text-right tabular-nums">{i.publishedListsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
              <span className="text-xs text-gray-500">Investors who keep their portfolio private are listed last, without a rank.</span>
              <Pager page={data.page} totalPages={data.totalPages} onPage={onPage} />
            </div>
          </div>
        )}
      </Card>
    </>
  );
}