// 2.8 Find Stocks + 2.9 Sort Stocks. The applied search lives in the URL (?text=..&index=..&sort=..&page=..)
import { useState, type FormEvent } from 'react';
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
  return <Card title="Find Stocks"><p>TODO</p></Card>;
}