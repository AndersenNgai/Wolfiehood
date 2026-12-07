import { useState, type FormEvent } from 'react';
import { PrimaryButton, SecondaryButton } from './Field';

const MAX = 1000;

interface Props {
  initial?: string;
  submitLabel?: string;
  placeholder?: string;
  onSubmit(text: string): Promise<void>;
  onCancel?(): void;
}

export default function CommentForm({ initial = '', submitLabel = 'Post', placeholder = 'Write a comment…', onSubmit, onCancel }: Props) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blank = text.trim() === '';
  const tooLong = text.length > MAX;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (blank || tooLong) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(text.trim());
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send it.');
    }
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mb-3">
      <textarea rows={3} value={text} placeholder={placeholder} aria-label={placeholder}
        onChange={e => { setText(e.target.value); setError(null); }}
        className={`w-full rounded border px-3 py-2 text-sm ${tooLong ? 'border-loss bg-red-50' : 'border-gray-300'}`} />
      <div className="flex items-center justify-between gap-3 mt-1">
        <span className={`text-xs ${tooLong ? 'text-loss font-semibold' : 'text-gray-500'}`}>
          {tooLong ? `Too long: ${text.length} / ${MAX} characters` : `${text.length} / ${MAX}`}
        </span>
        <div className="flex gap-2">
          {onCancel && <SecondaryButton onClick={onCancel} className="py-1 text-sm">Cancel</SecondaryButton>}
          <PrimaryButton type="submit" disabled={blank || tooLong || busy} className="py-1 text-sm disabled:opacity-40">{submitLabel}</PrimaryButton>
        </div>
      </div>
      {error && <p role="alert" className="text-loss text-sm mt-1">{error}</p>}
    </form>
  );
}