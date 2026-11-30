// Lists Screen: 2.19 Find Lists (by user name and/or stock), 2.20 Sort Lists, 2.14 Create List,
// and (logged in) "My drafts". Search lives in the URL like Find Stocks (?user=..&symbol=..&sort=..&page=..)
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import ListCard from '@/components/ListCard';
import Pager from '@/components/Pager';
import SortSelect from '@/components/SortSelect';
import { PrimaryButton } from '@/components/Field';
import { LIST_SORTS } from '@/lib/constants';

export default function ListsScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  // TODO 1: query from params; load published lists: useApi(() => api.findLists(query), [params.toString()])
  // TODO 2: if logged in, load my drafts too: api.getMyDrafts()
  // TODO 3: Create List (logged in only): const d = await api.createDraft(); navigate(`/lists/${d.id}`)
  // TODO 4: search form (user name, symbol) + Search / Clear, SortSelect, ListCards, Pager  (same idea as FindStocks)
  return <ScreenTitle title="Lists" note="TODO" />;
}