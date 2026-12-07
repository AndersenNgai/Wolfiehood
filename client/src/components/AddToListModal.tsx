import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/api';
import type { StockRating } from '@/types';
import { useApi } from './useApi';
import Modal from './Modal';
import { PrimaryButton, SecondaryButton } from './Field';
import { RATINGS } from '@/lib/constants';
import { shortDate } from '@/lib/DateUtil';

interface Props {
  symbol: string;
  name: string;
  onClose(): void;
}

export default function AddToListModal({ symbol, name, onClose }: Props) {
  const navigate = useNavigate();

  const { data: drafts, error: draftsError, loading } = useApi(() => api.getMyDrafts(), []);

  const [draftId, setDraftId] = useState<string>('new');
  const [rating, setRating] = useState<StockRating>('BUY');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const draft = draftId === 'new' ? await api.createDraft() : await api.getList(draftId);
      if (draft.items.some(i => i.symbol === symbol)) throw new Error(`${symbol} is already in that draft.`);
      const items = [...draft.items, { symbol, name, rating, targetPrice: null, note: null }];
      await api.updateList(draft.id, { items });
      navigate(`/lists/${draft.id}`); 
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add it.');
      setBusy(false);
    }
  }

  const box = 'w-full rounded border border-gray-300 px-3 py-2 bg-white';

  return (
    <Modal title={`Add ${symbol} to a list`} onClose={onClose}>
      <form onSubmit={add}>
        <label htmlFor="add-draft" className="block text-sm font-semibold mb-1">Draft</label>
        <select id="add-draft" className={`${box} mb-4`} value={draftId} onChange={e => { setDraftId(e.target.value); setError(null); }} disabled={loading}>
          <option value="new">New draft</option>
          {drafts?.map(d => (
            <option key={d.id} value={d.id}>
              Draft saved {shortDate(d.updatedAt)}{d.description ? ` · ${d.description}` : ''} ({d.stocksCount} stocks)
            </option>
          ))}
        </select>
        {draftsError && <p role="alert" className="mb-4 text-loss">{draftsError.message}</p>}

        <label htmlFor="add-rating" className="block text-sm font-semibold mb-1">Rating</label>
        <select id="add-rating" className={box} value={rating} onChange={e => setRating(e.target.value as StockRating)}>
          {RATINGS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>

        {error && <p role="alert" className="mt-3 text-loss">{error}</p>}

        <div className="flex justify-end gap-3 mt-5">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={busy || loading}>{busy ? 'Adding…' : 'Add'}</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}