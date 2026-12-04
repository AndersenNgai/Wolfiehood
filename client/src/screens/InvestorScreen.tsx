// Investor Screen (2.30): one user's public profile — rank, return and holdings (only if shared), published lists.
import { useState } from 'react';
import { useParams } from 'react-router';
import { api, ApiError } from '@/api';
import { useApi } from '@/components/useApi';
import { Card } from '@/components/Layout';
import Avatar from '@/components/Avatar';
import Change from '@/components/Change';
import ListCard from '@/components/ListCard';
import Pager from '@/components/Pager';
import NotFoundScreen from './NotFoundScreen';
import { money } from '@/lib/format';

export default function InvestorScreen() {
  const { id = '' } = useParams();
  // TODO 1: state listPage; load: useApi(() => api.getInvestor(id, listPage), [id, listPage]); 404 -> NotFound
  // TODO 2: header: big Avatar, username, rank, total return  (null -> "This investor keeps their portfolio private")
  // TODO 3: holdings table only when holdings !== null
  // TODO 4: published lists as ListCards + Pager
  return <Card title={`Investor ${id}`}><p>TODO</p></Card>;
}