// "‹ Prev  Page 2 of 7  Next ›" under any table or list that comes back as a Page<T>.
interface Props {
  page: number;          // 1-based
  pageSize: number;
  total: number;
  onPage(page: number): void;
}

export default function Pager({ page, pageSize, total, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const btn = 'px-3 py-1 rounded border border-gray-300 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50';
  return (
    <div className="flex items-center justify-center gap-3 mt-4 text-sm" aria-label="pages">
      <button className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Prev</button>
      <span>Page {page} of {pages}</span>
      <button className={btn} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next ›</button>
    </div>
  );
}