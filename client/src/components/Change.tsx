// A green "+1.84%" or red "-0.44%" (or a grey dash when there is no data).
import { changeColor, percent } from '@/lib/format';

export default function Change({ value }: { value: number | null | undefined }) {
  return <span className={changeColor(value)}>{percent(value)}</span>;
}