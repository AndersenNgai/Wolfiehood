// Add to List Modal (2.16): pick one of my drafts (or a new draft) and a rating, then add the stock.
import { useState } from 'react';
import { api } from '@/api';
import type { Rating } from '@/types';
import { useApi } from './useApi';
import Modal from './Modal';
import { PrimaryButton, SecondaryButton } from './Field';
import { RATINGS } from '@/lib/constants';

interface Props {
  symbol: string;
  onClose(): void;
}

export default function AddToListModal({ symbol, onClose }: Props) {
  // TODO 1: load my drafts: useApi(() => api.getMyDrafts(), [])
  // TODO 2: state: draftId (string | 'new'), rating (default 'BUY'), error, done message
  // TODO 3: add: await api.addToDraft(draftId, symbol, rating)
  //         -> show "Added to draft" (+ link to /lists/{id}); a duplicate symbol shows the server's error
  // TODO 4: draw: select of drafts + "New draft", select of RATINGS, Cancel + Add
  return <Modal title={`Add ${symbol} to a list`} onClose={onClose}><p>TODO</p></Modal>;
}