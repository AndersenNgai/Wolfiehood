// A labelled input with its error right under it (2.1: feedback right at the field). Plus 2 buttons.
import type { ButtonHTMLAttributes, InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
}

export default function Field({ label, error, id, ...input }: Props) {
  // TODO 1: inputId = id ?? 'f-' + label in lower case with spaces -> '-'   (e.g. "User name" -> "f-user-name")
  //         (tests and <label htmlFor> use this id)
  // TODO 2: <label htmlFor={inputId}>, <input id={inputId} {...input}/> (red border when error), error text under it
  return <div><label>{label}</label><input id={id} {...input} />{error && <p>{error}</p>}</div>;
}

/** main red button */
export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  // TODO: red background, white bold text, faded when disabled; keep props.className too
  return <button {...props} />;
}

/** plain white button (Cancel) */
export function SecondaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  // TODO: white with grey border; type="button" so it never submits a form
  return <button type="button" {...props} />;
}