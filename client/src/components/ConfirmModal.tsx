// "Are you sure?" — Verify Delete List, Verify Delete Comment, Verify Start Over.
import type { ReactNode } from 'react';
import Modal from './Modal';

interface Props {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  onConfirm(): Promise<void> | void;
  onCancel(): void;
}

export default function ConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel }: Props) {
  // TODO 1: state: busy, error
  // TODO 2: confirm(): busy=true; try await onConfirm()  catch -> show error, busy=false
  // TODO 3: draw: message, error, Cancel + red confirm button (disabled while busy)
  void onConfirm;
  return <Modal title={title} onClose={onCancel}><p>{message}</p><p>TODO buttons: {confirmLabel}</p></Modal>;
}