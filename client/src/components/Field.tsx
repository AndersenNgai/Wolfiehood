import type { ButtonHTMLAttributes, InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
}

export default function Field({ label, error, id, ...input }: Props) {
  const inputId = id ?? 'f-' + label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-semibold mb-1">{label}</label>
      <input id={inputId} {...input} aria-invalid={!!error} aria-describedby={error ? `${inputId}-err` : undefined}
        className={`w-full rounded border px-3 py-2 ${error ? 'border-loss bg-red-50' : 'border-gray-300'} disabled:bg-gray-100 disabled:text-gray-500`} />
      {error && <p id={`${inputId}-err`} className="text-loss text-sm mt-1">{error}</p>}
    </div>
  );
}

export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`px-5 py-2 rounded bg-wolfie text-white font-semibold hover:bg-wolfie-dark disabled:opacity-40 disabled:cursor-not-allowed ${props.className ?? ''}`} />;
}

export function SecondaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`px-5 py-2 rounded border border-gray-300 bg-white hover:bg-gray-50 ${props.className ?? ''}`} />;
}