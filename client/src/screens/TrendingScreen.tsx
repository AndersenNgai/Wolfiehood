// Trending Screen (2.22): top 25 stocks by recommendation score, plus the "How the score works" card.
import { Link } from 'react-router';
import { api } from '@/api';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import Change from '@/components/Change';
import { money } from '@/lib/format';

export default function TrendingScreen() {
  // TODO 1: load: useApi(() => api.getTrending(), [])
  // TODO 2: table: # | Symbol (link to /stocks/X) | Name | Score | Investors | Bullish (green) | Bearish (red) | Price | Day
  // TODO 3: empty -> "No published lists yet."
  // TODO 4: right side card explaining the score (copy your mockup)
  return <ScreenTitle title="Trending Stocks" note="TODO" />;
}