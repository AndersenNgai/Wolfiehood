// Edit List Modal (2.15): change description, add / remove / move rows, set rating, target, note.
// Undo / Redo with jsTPS (Command pattern). Save keeps it a draft; Publish makes it public (can't edit after).
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/api';
import type { ListDTO } from '@/types';
import Modal from './Modal';
import { PrimaryButton, SecondaryButton } from './Field';
import { jsTPS } from '@/lib/jsTPS';
import { AddRow_Transaction, EditRow_Transaction, MoveRow_Transaction, RemoveRow_Transaction, type ListModel, type Row } from '@/lib/transactions';
import { RATINGS } from '@/lib/constants';

interface Props {
  list: ListDTO;
  onSaved(list: ListDTO): void;
  onClose(): void;
}

export default function EditListModal({ list, onSaved, onClose }: Props) {
  // TODO 1: state: description, rows (Row[] from list.items)
  // TODO 2: rowsRef = useRef(rows) and keep it updated — transactions must read the LATEST rows
  //         model: ListModel = { getRows: () => rowsRef.current, setRows: r => { rowsRef.current = r; setRows(r); } }
  // TODO 3: tps = useMemo(() => new jsTPS(), []);  re-render when it changes: useEffect(() => tps.subscribe(...), [tps])
  // TODO 4: actions -> tps.addTransaction(new XxxRow_Transaction(model, ...))
  //         add symbol (check it exists with api.getStock, no duplicates), remove, move up/down, edit rating/target/note
  // TODO 5: Ctrl+Z / Ctrl+Y keyboard shortcuts (optional) + Undo / Redo buttons (disabled when nothing to undo/redo)
  // TODO 6: save(publish): await api.saveList(list.id, { description, items: rows with position }, publish) -> onSaved
  //         Publish needs at least 1 stock (server checks too)
  return <Modal title="Edit List" onClose={onClose} wide><p>TODO</p></Modal>;
}