// The 4 list-editor changes (2.15), each a Transaction for jsTPS.
// They change rows through a ListModel (the Edit List modal gives one that calls setState).
import type { Transaction } from './jsTPS';
import type { ListItemDTO } from '../types';

export type Row = Omit<ListItemDTO, 'position'>;

export interface ListModel {
  getRows(): Row[];
  setRows(rows: Row[]): void;
}
// Rule for all 4: never change the array in place — copy it ([...rows]), change the copy, setRows(copy).

/** add a row at the end (or at index) — undo removes it */
export class AddRow_Transaction implements Transaction {
  private model: ListModel; private row: Row; private index: number;
  constructor(model: ListModel, row: Row, index?: number) {
    this.model = model; this.row = row; this.index = index ?? model.getRows().length;
  }
  executeDo() { /* TODO: splice row in at index */ }
  executeUndo() { /* TODO: splice it out */ }
  toString() { return `Add ${this.row.symbol}`; }
}

/** remove the row at index — remember it so undo can put it back */
export class RemoveRow_Transaction implements Transaction {
  private model: ListModel; private index: number; private removed: Row;
  constructor(model: ListModel, index: number) {
    this.model = model; this.index = index; this.removed = model.getRows()[index];
  }
  executeDo() { /* TODO */ }
  executeUndo() { /* TODO */ }
  toString() { return `Remove ${this.removed.symbol}`; }
}

/** move a row from -> to; undo moves it to -> from */
export class MoveRow_Transaction implements Transaction {
  private model: ListModel; private from: number; private to: number;
  constructor(model: ListModel, from: number, to: number) {
    this.model = model; this.from = from; this.to = to;
  }
  executeDo() { /* TODO */ }
  executeUndo() { /* TODO */ }
  toString() { return `Move ${this.from} -> ${this.to}`; }
}

/** change rating / target price / note of one row; keep before + after */
export class EditRow_Transaction implements Transaction {
  private model: ListModel; private index: number; private before: Row; private after: Row;
  constructor(model: ListModel, index: number, changes: Partial<Pick<Row, 'rating' | 'targetPrice' | 'note'>>) {
    this.model = model; this.index = index;
    this.before = model.getRows()[index];
    this.after = { ...this.before, ...changes };
  }
  executeDo() { /* TODO: put `after` at index */ }
  executeUndo() { /* TODO: put `before` at index */ }
  toString() { return `Edit ${this.before.symbol}`; }
}