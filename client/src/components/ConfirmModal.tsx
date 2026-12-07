import { useState, type ReactNode } from 'react';
import Modal from './Modal';

interface Props {
  title: string; 
  message: ReactNode;
  confirmLabel?: string;
  onConfirm(): Promise<void> | void;
  onCancel(): void;
}


export default function ConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try { await onConfirm(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={onCancel}>
      <p className="mb-6">{message}</p>
      {error && <p className="mb-4 text-loss text-sm">{error}</p>}
      <div className="flex justify-end gap-3">
        <button onClick={onCancel} className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-50">Cancel</button>
        <button onClick={confirm} disabled={busy} className="px-4 py-2 rounded bg-wolfie text-white font-semibold hover:bg-wolfie-dark disabled:opacity-50">
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}