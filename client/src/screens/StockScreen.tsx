// Stock Screen: 2.10 Research Stock, 2.11 Buy or Sell (Trade Modal), 2.16 Add to List (modal), 2.23-2.27 comments
import { useState } from 'react';
import { useParams } from 'react-router';
import { api, ApiError } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import Change from '@/components/Change';
import TradeModal from '@/components/TradeModal';
import AddToListModal from '@/components/AddToListModal';
import CommentSection from '@/components/CommentSection';
import NotFoundScreen from './NotFoundScreen';
import { compact, money, percent } from '@/lib/format';

export default function StockScreen() {
  const { symbol = '' } = useParams();
  const { user } = useAuth();

  // TODO 1: load the stock: useApi(() => api.getStock(symbol), [symbol])
  // TODO 2: 404 -> <NotFoundScreen what="stock" />   (error instanceof ApiError && error.isNotFound())
  // TODO 3: which modal is open: useState<'trade' | 'add' | null>(null)

  // TODO 4: header: symbol, name, exchange, sector, indexes, price + <Change/>
  //         Buy/Sell and Add to List buttons ONLY when user is logged in (2.5: hide from guests)
  // TODO 5: Statistics card (open, high, low, 52-week, volume, market cap, P/E) — null shows "—"
  // TODO 6: Returns card (1W 1M 3M 6M 1Y) — null shows "—"
  // TODO 7: Fundamentals card (ETF has none -> say so)
  // TODO 8: Ratings summary (count per rating + average target)
  // TODO 9: link "Lists that include {symbol}" -> /lists?symbol={symbol}
  // TODO 10: <CommentSection target={{ kind: 'stock', symbol }} />
  // TODO 11: {open === 'trade' && <TradeModal .../>}  {open === 'add' && <AddToListModal .../>}

  return <ScreenTitle title={symbol} note="TODO" />;
}