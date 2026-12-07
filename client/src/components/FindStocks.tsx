// 2.8 Find Stocks + 2.9 Sort Stocks. The applied search lives in the URL (?text=..&index=..&sort=..&page=..)
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '@/api';
import type { StockQuery } from '@/types';
import { useApi } from './useApi';
import { Card } from './Layout';
import StockTable from './StockTable';
import Pager from './Pager';
import SortSelect from './SortSelect';
import { PrimaryButton, SecondaryButton } from './Field';
import { INDEXES, SECTORS, STOCK_SORTS } from '@/lib/constants';

const box = 'border border-gray-300 rounded px-2 py-1.5 bg-white text-sm';

export default function FindStocks() {
  const [params, setParams] = useSearchParams();

  // TODO 1: build `query: StockQuery` from params (text, index, sector, type, min, max, sort, page)

  // TODO 2: load:  useApi(() => api.findStocks(query), [params.toString()])

  // TODO 3: form state (one useState per box), starting from params

  // TODO 4: onSearch(e: FormEvent) — copy non-empty boxes + current sort into new URLSearchParams, setParams
  // TODO 5: onClear() — empty every box, setParams({})
  // TODO 6: onSort(value) — copy params, set sort, delete page, setParams
  // TODO 7: onPage(n) — copy params, set page, setParams

  // TODO 8: draw the form, the "N stocks" count + SortSelect, the StockTable and the Pager
  // 1. URL -> query (what the table shows)
  const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);
  const query: StockQuery = {
    search: params.get('search') ?? undefined,
    index: params.get('index') ?? undefined,
    sector: params.get('sector') ?? undefined,
    type: (params.get('type') as StockQuery['type']) ?? undefined,
    minPrice: num('minPrice'),
    maxPrice: num('maxPrice'),
    sort: params.get('sort') ?? 'symbolaz',
    page: num('page') ?? 1,
  };

  // 2. load again whenever the URL changes
  const { data, error, loading } = useApi(() => api.findStocks(query), [params.toString()]);

  // 3. the boxes (what the user is typing), starting from the URL
  const [text, setText] = useState(params.get('search') ?? '');
  const [index, setIndex] = useState(params.get('index') ?? '');
  const [sector, setSector] = useState(params.get('sector') ?? '');
  const [type, setType] = useState(params.get('type') ?? '');
  const [min, setMin] = useState(params.get('minPrice') ?? '');
  const [max, setMax] = useState(params.get('maxPrice') ?? '');

  // when the URL changes some other way (Back, Forward, Clear, a link), put its values back in the boxes
  useEffect(() => {
    setText(params.get('search') ?? ''); setIndex(params.get('index') ?? ''); setSector(params.get('sector') ?? '');
    setType(params.get('type') ?? ''); setMin(params.get('minPrice') ?? ''); setMax(params.get('maxPrice') ?? '');
  }, [params]);

  // 4. Search (also ENTER in any box, because it's a <form>)
  function onSearch(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    const put = (k: string, v: string) => { if (v.trim()) next.set(k, v.trim()); };
    put('search', text); put('index', index); put('sector', sector); put('type', type); put('minPrice', min); put('maxPrice', max);
    if (params.get('sort')) next.set('sort', params.get('sort')!);   // keep the sort; no page = page 1
    setParams(next);
  }

  // 5. Clear: show everything (the effect above empties the boxes)
  function onClear() {
    setParams({});
  }

  // 6. Sort: keep the search, back to page 1
  function onSort(value: string) {
    const next = new URLSearchParams(params);
    next.set('sort', value);
    next.delete('page');
    setParams(next);
  }

  // 7. Page
  function onPage(n: number) {
    const next = new URLSearchParams(params);
    next.set('page', String(n));
    setParams(next);
  }

  return (
    <Card>
      <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
        <h2 className="text-lg font-bold">Find Stocks</h2>
        <SortSelect options={STOCK_SORTS} value={query.sort!} onChange={onSort} />
      </div>

      <form onSubmit={onSearch} className="flex flex-wrap items-center gap-2 mb-4">
        <input className={`${box} w-56`} placeholder="Symbol or name" aria-label="Symbol or name" value={text} onChange={e => setText(e.target.value)} />
        <select className={box} aria-label="Index" value={index} onChange={e => setIndex(e.target.value)}>
          <option value="">Any index</option>
          {INDEXES.map(i => <option key={i} value={i}>{i}</option>)}
        </select>
        <select className={box} aria-label="Sector" value={sector} onChange={e => setSector(e.target.value)}>
          <option value="">Any sector</option>
          {SECTORS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className={box} aria-label="Type" value={type} onChange={e => setType(e.target.value)}>
          <option value="">Stocks and ETFs</option>
          <option value="stock">Stocks only</option>
          <option value="ETF">ETFs only</option>
        </select>
        <input className={`${box} w-24`} type="number" min="0" step="any" placeholder="Min $" aria-label="Minimum price" value={min} onChange={e => setMin(e.target.value)} />
        <input className={`${box} w-24`} type="number" min="0" step="any" placeholder="Max $" aria-label="Maximum price" value={max} onChange={e => setMax(e.target.value)} />
        <PrimaryButton type="submit" className="py-1.5">Search</PrimaryButton>
        <SecondaryButton onClick={onClear} className="py-1.5">Clear</SecondaryButton>
      </form>

      {error && <p className="text-loss">{error.message}</p>}
      {data && (
        // keep the old table visible (faded) while the next page loads, so nothing jumps
        <div className={loading ? 'opacity-50' : ''}>
          <StockTable stocks={data.stocks} />
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-600">{data.stockCount} results</span>
            <Pager page={data.page} totalPages={data.totalPages} onPage={onPage} />
          </div>
        </div>
      )}
    </Card>
  );
}