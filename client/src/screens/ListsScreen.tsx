import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '@/api';
import type { ListQuery } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import ListCard from '@/components/ListCard';
import Pager from '@/components/Pager';
import SortSelect from '@/components/SortSelect';
import { PrimaryButton, SecondaryButton } from '@/components/Field';
import { LIST_SORTS } from '@/lib/constants';

const box = 'border border-gray-300 rounded px-2 py-1.5 bg-white text-sm';


export default function ListsScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const query: ListQuery = {
    ownerUsername: params.get('ownerUsername') ?? undefined,
    symbol: params.get('symbol') ?? undefined,
    sort: params.get('sort') ?? 'datenewold',
    page: Number(params.get('page') ?? 1),
  };
  const { data, error, loading } = useApi(() => api.findLists(query), [params.toString(), user?.id]);

  const [owner, setOwner] = useState(params.get('ownerUsername') ?? '');
  const [symbol, setSymbol] = useState(params.get('symbol') ?? '');
  useEffect(() => {
    setOwner(params.get('ownerUsername') ?? '');
    setSymbol(params.get('symbol') ?? '');
  }, [params]);

  const [createError, setCreateError] = useState<string | null>(null);
  function onSearch(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (owner.trim()) next.set('ownerUsername', owner.trim());
    if (symbol.trim()) next.set('symbol', symbol.trim().toUpperCase());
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

  async function onCreate() {
    setCreateError(null);
    try {
      const draft = await api.createDraft();
      navigate(`/lists/${draft.id}`, { state: { edit: true } });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create a list.');
    }
  }

  const noCriteria = !query.ownerUsername && !query.symbol;
  const title = user && noCriteria ? 'My Recommendation Lists' : 'Recommendation Lists';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{title}</h1>
        <div className="flex items-center gap-3">
          <SortSelect options={LIST_SORTS} value={query.sort!} onChange={onSort} />
          {user && <PrimaryButton onClick={onCreate}>Create List</PrimaryButton>}
        </div>
      </div>
      {createError && <p className="text-loss">{createError}</p>}

      <Card className="py-4">
        <form onSubmit={onSearch} className="flex flex-wrap items-center gap-2">
          <input className={`${box} w-56`} placeholder="Owner's user name" aria-label="Owner's user name" value={owner} onChange={e => setOwner(e.target.value)} />
          <input className={`${box} w-40`} placeholder="Symbol" aria-label="Symbol" value={symbol} onChange={e => setSymbol(e.target.value)} />
          <PrimaryButton type="submit" className="py-1.5">Search</PrimaryButton>
          <SecondaryButton onClick={() => setParams({})} className="py-1.5">Clear</SecondaryButton>
        </form>
      </Card>

      {error && <p className="text-loss">{error.message}</p>}
      {data && data.lists.length === 0 && (
        <Card><p className="text-gray-600">{user && noCriteria ? 'You have no lists yet. Click Create List to start one.' : 'No lists match.'}</p></Card>
      )}
      {data && data.lists.length > 0 && (
        <div className={loading ? 'opacity-50' : ''}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.lists.map(l => <ListCard key={l.id} list={l} />)}
          </div>
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-600">{data.totalCount} results</span>
            <Pager page={data.page} totalPages={data.totalPages} onPage={onPage} />
          </div>
        </div>
      )}
    </div>
  );
}