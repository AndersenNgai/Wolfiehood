interface Props {
  page: number;
  totalPages: number;
  onPage(page: number): void;
}

export default function Pager({ page, totalPages, onPage }: Props) {
  const btn = 'px-3 py-1.5 rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center gap-3 text-sm" aria-label="pages">
      <button className={btn} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {Math.max(1, totalPages)}</span>
      <button className={btn} disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}