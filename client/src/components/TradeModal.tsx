// Trade Modal (2.11 Buy or Sell, 2.37 Trading Rules). Used on the Stock Screen and the Portfolio Screen.
import { useState } from 'react';
import { api } from '@/api';
import type { Side } from '@/types';
import Modal from './Modal';
import { PrimaryButton, SecondaryButton } from './Field';
import { money } from '@/lib/format';
import * as Rules from '@/lib/TradeRules';

interface Props {
  symbol: string;
  price: number;          // latest close
  cash: number;           // user's cash (for the "not enough cash" check)
  sharesHeld: number;     // how many the user owns now (for the "can't sell more" check)
  onDone(): void;         // trade succeeded -> parent reloads
  onClose(): void;
}

export default function TradeModal(props: Props) {
  // TODO 1: state: side ('BUY' | 'SELL'), shares text, server error, busy
  // TODO 2: n = Number(shares); estimate = Rules.estimateTotal(n, price)
  // TODO 3: problem = Rules.validateShares(n) ?? (BUY ? Rules.checkBuy(...) : Rules.checkSell(...))
  //         show problem under the box; disable Confirm while there is one
  // TODO 4: confirm: await api.trade(symbol, side, n) -> onDone()   catch -> show err.message
  // TODO 5: draw: Buy/Sell toggle, shares box, "Estimated total", cash / shares held, Cancel + Confirm
  return <Modal title={`Trade ${props.symbol}`} onClose={props.onClose}><p>TODO</p></Modal>;
}