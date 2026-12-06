import { changeColor, percent } from '@/lib/format';

export default function Change({ value }: { value: number | null | undefined }) {
  return <span className={changeColor(value)}>{percent(value)}</span>;
}