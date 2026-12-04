// The grey overlay + white box every modal uses (Trade, Add to List, Edit List, and the Verify ones).
// Escape or clicking the grey area closes it.
import { useEffect, type ReactNode } from 'react';

interface Props {
  title: string;
  onClose(): void;
  children: ReactNode;
  wide?: boolean;
}

export default function Modal({ title, onClose, children, wide = false }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className={`bg-white rounded-lg shadow-xl w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[90vh] overflow-auto`}
        onMouseDown={e => e.stopPropagation()}>
        <div className="bg-wolfie text-white px-6 py-3 rounded-t-lg font-semibold">{title}</div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}