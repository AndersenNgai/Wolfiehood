// A text box + Post button. Used for a new comment, a reply, and editing.
import { useState, type FormEvent } from 'react';
import { PrimaryButton, SecondaryButton } from './Field';

interface Props {
  initial?: string;                     // for editing
  submitLabel?: string;                 // "Post", "Reply", "Save"
  onSubmit(text: string): Promise<void>;
  onCancel?(): void;
}

export default function CommentForm({ initial = '', submitLabel = 'Post', onSubmit, onCancel }: Props) {
  // TODO 1: state: text (starts as initial), busy, error
  // TODO 2: submit(e): blank (only spaces) -> don't send; else await onSubmit(text.trim()), clear box
  // TODO 3: draw: <textarea>, Cancel (if onCancel), submit button disabled while blank or busy
  return <form><p>TODO</p></form>;
}