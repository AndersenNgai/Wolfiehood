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

export default function CommentForm({ initial = '', submitLabel = 'Post', onSubmit, onCancel }: Props) {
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
  return <form><p>TODO</p></form>;
}