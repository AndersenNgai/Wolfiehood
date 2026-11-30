// Portfolio Screen (logged in only): 2.12 View Portfolio, 2.11 trade from here, 2.13 Start Over (Verify Start Over Modal).
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api';
import { useApi } from '@/components/useApi';
import { Card, ScreenTitle } from '@/components/Layout';
import Change from '@/components/Change';
import Pager from '@/components/Pager';
import TradeModal from '@/components/TradeModal';
import ConfirmModal from '@/components/ConfirmModal';
import { money, percent } from '@/lib/format';
import { shortDate } from '@/lib/DateUtil';

export default function PortfolioScreen() {
  // TODO 1: state: tradePage; load: useApi(() => api.getPortfolio(tradePage), [tradePage])
  // TODO 2: summary cards: Equity, Cash, Holdings value, Total return (<Change/>), "as of" date
  // TODO 3: positions table: Symbol | Shares | Avg cost | Price | Day | Value | Gain  + Buy/Sell button per row
  //         empty -> "No positions yet. Find a stock on Markets to buy."
  // TODO 4: trade history table (date, side, symbol, shares, price, total) + Pager
  // TODO 5: Start Over button -> ConfirmModal -> await api.startOver(); reload
  // TODO 6: {trading && <TradeModal symbol=... price=... cash=... sharesHeld=... onDone={reload} onClose=.../>}
  return <ScreenTitle title="Portfolio" note="TODO" />;
}
