import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api } from '@/api';
import type { FindStockSummaryDTO, ListDetailsDTO, StockRating } from '@/types';
import Modal from './Modal';
import { PrimaryButton, SecondaryButton } from './Field';
import { jsTPS } from '@/lib/jsTPS';
import { AddRow_Transaction, EditRow_Transaction, MoveRow_Transaction, RemoveRow_Transaction, type ListModel, type Row } from '@/lib/transactions';
import { RATINGS } from '@/lib/constants';
import { money } from '@/lib/format';

interface Props {
  list: ListDetailsDTO;
  onSaved(list: ListDetailsDTO): void;
  onClose(): void;
}

const small = 'border border-gray-300 rounded px-2 py-1 text-sm bg-white';
const iconBtn = 'w-7 h-7 rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed';


export default function EditListModal({ list, onSaved, onClose }: Props) {
  const [description, setDescription] = useState(list.description ?? '');
  const [rows, setRows] = useState<Row[]>(() => list.items.map(r => ({ ...r, note: r.note ?? '' })));

  const rowsRef = useRef(rows);
  const model: ListModel = useMemo(() => ({
    getRows: () => rowsRef.current,
    setRows: r => { rowsRef.current = r; setRows(r); },
  }), []);

  const tps = useMemo(() => new jsTPS(), []);
  const [, setTick] = useState(0);
  useEffect(() => tps.subscribe(() => setTick(t => t + 1)), [tps]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select');
      if (!(e.ctrlKey || e.metaKey) || typing) return;
      if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); tps.undoTransaction(); }
      if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) { e.preventDefault(); tps.doTransaction(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [tps]);

  const [search, setSearch] = useState('');
  const [results, setResults] = useState<FindStockSummaryDTO[]>([]);
  const [addError, setAddError] = useState<string | null>(null);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    setAddError(null);
    if (!search.trim()) { setResults([]); return; }
    const r = await api.findStocks({ search: search.trim(), page: 1 });
    setResults(r.stocks.slice(0, 6));
    if (r.stocks.length === 0) setAddError('No stock matches that.');
  }

  function add(s: FindStockSummaryDTO) {
    if (rowsRef.current.some(r => r.symbol === s.symbol)) {
      setAddError(`${s.symbol} is already in this list.`);
      return;
    }
    tps.addTransaction(new AddRow_Transaction(model, { symbol: s.symbol, name: s.name, rating: 'BUY', targetPrice: null, note: '' }));
    setSearch('');
    setResults([]);
    setAddError(null);
  }

  const edit = (i: number, changes: Partial<Pick<Row, 'rating' | 'targetPrice' | 'note'>>) =>
    tps.addTransaction(new EditRow_Transaction(model, i, changes));
  const move = (from: number, to: number) => tps.addTransaction(new MoveRow_Transaction(model, from, to));
  const remove = (i: number) => tps.addTransaction(new RemoveRow_Transaction(model, i));

  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function save(publish: boolean) {
    setBusy(true);
    setSaveError(null);
    try {
      const items = rows.map(r => ({ symbol: r.symbol, name: r.name, rating: r.rating, targetPrice: r.targetPrice, note: r.note }));
      const saved = await api.saveList(list.id, { description: description, items, published: publish });
      onSaved(saved);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save the list.');
      setBusy(false);
    }
  }
  return (
    <Modal title="Edit List" onClose={onClose} wide>
      <label htmlFor="list-description" className="block text-sm font-semibold mb-1">Description (optional)</label>
      <textarea id="list-description" rows={2} value={description} onChange={e => setDescription(e.target.value)}
        className="w-full rounded border border-gray-300 px-3 py-2 text-sm mb-4" />

      <form onSubmit={onSearch} className="flex gap-2 mb-2">
        <input className={`${small} flex-1 py-1.5`} placeholder="Search for a stock to add (symbol or name)" aria-label="Search for a stock to add"
          value={search} onChange={e => setSearch(e.target.value)} />
        <SecondaryButton type="submit" className="py-1.5">Search</SecondaryButton>
      </form>
      {results.length > 0 && (
        <ul className="border border-gray-200 rounded mb-2 divide-y divide-gray-100">
          {results.map(s => (
            <li key={s.symbol}>
              <button type="button" onClick={() => add(s)} className="w-full flex justify-between px-3 py-2 text-sm text-left hover:bg-gray-50">
                <span><b>{s.symbol}</b> {s.name}</span><span className="text-gray-500">{money(s.price)} · Add</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {addError && <p className="text-loss text-sm mb-2">{addError}</p>}

      {rows.length === 0 ? (
        <p className="text-gray-500 text-sm py-4">No stocks yet. Search above to add one.</p>
      ) : (
        <table className="w-full text-sm mt-2">
          <thead className="text-gray-500 border-b border-gray-200">
            <tr>
              <th className="py-1 pr-2 font-normal text-left">Stock</th>
              <th className="py-1 pr-2 font-normal text-left">Rating</th>
              <th className="py-1 pr-2 font-normal text-left">Target $</th>
              <th className="py-1 pr-2 font-normal text-left">Note</th>
              <th className="py-1 font-normal"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.symbol} className="border-b border-gray-100 last:border-0">
                <td className="py-1.5 pr-2"><b>{r.symbol}</b> <span className="text-gray-500 hidden sm:inline">{r.name}</span></td>
                <td className="py-1.5 pr-2">
                  <select className={small} aria-label={`Rating for ${r.symbol}`} value={r.rating} onChange={e => edit(i, { rating: e.target.value as StockRating })}>
                    {RATINGS.map(x => <option key={x.value} value={x.value}>{x.label}</option>)}
                  </select>
                </td>
                <td className="py-1.5 pr-2">
                  <input key={`t-${r.symbol}-${r.targetPrice}`} className={`${small} w-24`} type="number" min="0" step="any" aria-label={`Target price for ${r.symbol}`}
                    defaultValue={r.targetPrice ?? ''}
                    onBlur={e => {
                      const v = e.target.value === '' ? null : Number(e.target.value);
                      if (v !== r.targetPrice && (v === null || v >= 0)) edit(i, { targetPrice: v });
                    }} />
                </td>
                <td className="py-1.5 pr-2">
                  <input key={`n-${r.symbol}-${r.note}`} className={`${small} w-full`} aria-label={`Note for ${r.symbol}`} defaultValue={r.note}
                    onBlur={e => { if (e.target.value !== r.note) edit(i, { note: e.target.value }); }} />
                </td>
                <td className="py-1.5 whitespace-nowrap text-right">
                  <button type="button" className={iconBtn} aria-label={`Move ${r.symbol} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button>{' '}
                  <button type="button" className={iconBtn} aria-label={`Move ${r.symbol} down`} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)}>↓</button>{' '}
                  <button type="button" className={`${iconBtn} text-loss`} aria-label={`Remove ${r.symbol}`} onClick={() => remove(i)}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {saveError && <p role="alert" className="text-loss mt-3">{saveError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
        <div className="flex gap-2">
          <SecondaryButton onClick={() => tps.undoTransaction()} disabled={!tps.hasTransactionToUndo()} className="disabled:opacity-40">Undo</SecondaryButton>
          <SecondaryButton onClick={() => tps.doTransaction()} disabled={!tps.hasTransactionToDo()} className="disabled:opacity-40">Redo</SecondaryButton>
        </div>
        <div className="flex gap-2">
          <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
          <SecondaryButton onClick={() => save(false)} disabled={busy} className="disabled:opacity-40">Save Draft</SecondaryButton>
          <PrimaryButton onClick={() => save(true)} disabled={busy || rows.length === 0}
            title={rows.length === 0 ? 'Add at least one stock to publish' : undefined}>Publish</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}