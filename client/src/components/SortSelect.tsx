// "Sort by [ Price (high to low) ▾ ]" — used by Sort Stocks (2.9), Sort Lists (2.20), comments and investors.
export interface SortOption { value: string; label: string }

interface Props {
  options: SortOption[];
  value: string;
  onChange(value: string): void;
  label?: string;
}

export default function SortSelect({ options, value, onChange, label = 'Sort by' }: Props) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-gray-600">{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)} className="border border-gray-300 rounded px-2 py-1 bg-white">
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}