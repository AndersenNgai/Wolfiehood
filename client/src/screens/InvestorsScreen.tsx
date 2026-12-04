// Investors Screen: 2.29 View Leaderboard (default sort = total return Hi-Lo; private users last, no rank)
// and 2.28 Find Investors (by user name). Search in the URL (?text=..&sort=..&page=..)
import { Link, useSearchParams } from 'react-router';
import { api } from '@/api';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import Avatar from '@/components/Avatar';
import Change from '@/components/Change';
import Pager from '@/components/Pager';
import SortSelect from '@/components/SortSelect';
import { INVESTOR_SORTS } from '@/lib/constants';

export default function InvestorsScreen() {
  const [params, setParams] = useSearchParams();
  // TODO 1: query from params; load: useApi(() => api.findInvestors(query), [params.toString()])
  // TODO 2: search box + Search / Clear, SortSelect
  // TODO 3: table: Rank ("—" if null) | Avatar + name (link /investors/{id}) | Total return ("Private" if null) | Published lists
  // TODO 4: Pager
  return <ScreenTitle title="Investors" note="TODO" />;
}