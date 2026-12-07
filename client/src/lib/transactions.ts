import type { Transaction } from './jsTPS';
import type { ListItemDTO } from '../types';

export type Row = Omit<ListItemDTO, 'note'> & { note: string };

export interface ListModel {
  getRows(): Row[];
  setRows(rows: Row[]): void;
}

export class AddRow_Transaction implements Transaction {
  private model: ListModel;
  private row: Row;
  private index: number;
  constructor(model: ListModel, row: Row, index?: number) {
    this.model = model;
    this.row = row;
    this.index = index ?? model.getRows().length;
  }
  executeDo() {
    const rows = [...this.model.getRows()];
    rows.splice(this.index, 0, this.row);
    this.model.setRows(rows);
  }
  executeUndo() {
    const rows = [...this.model.getRows()];
    rows.splice(this.index, 1);
    this.model.setRows(rows);
  }
  toString() { return `Add ${this.row.symbol}`; }
}

export class RemoveRow_Transaction implements Transaction {
  private model: ListModel;
  private index: number;
  private removed: Row;
  constructor(model: ListModel, index: number) {
    this.model = model;
    this.index = index;
    this.removed = model.getRows()[index];
  }
  executeDo() {
    const rows = [...this.model.getRows()];
    rows.splice(this.index, 1);
    this.model.setRows(rows);
  }
  executeUndo() {
    const rows = [...this.model.getRows()];
    rows.splice(this.index, 0, this.removed);
    this.model.setRows(rows);
  }
  toString() { return `Remove ${this.removed.symbol}`; }
}

export class MoveRow_Transaction implements Transaction {
  private model: ListModel;
  private from: number;
  private to: number;
  constructor(model: ListModel, from: number, to: number) {
    this.model = model;
    this.from = from;
    this.to = to;
  }
  private move(from: number, to: number) {
    const rows = [...this.model.getRows()];
    const [row] = rows.splice(from, 1);
    rows.splice(to, 0, row);
    this.model.setRows(rows);
  }
  executeDo() { this.move(this.from, this.to); }
  executeUndo() { this.move(this.to, this.from); }
  toString() { return `Move ${this.from} -> ${this.to}`; }
}

export class EditRow_Transaction implements Transaction {
  private model: ListModel;
  private index: number;
  private before: Row;
  private after: Row;
  constructor(model: ListModel, index: number, changes: Partial<Pick<Row, 'rating' | 'targetPrice' | 'note'>>) {
    this.model = model;
    this.index = index;
    this.before = model.getRows()[index];
    this.after = { ...this.before, ...changes };
  }
  private put(row: Row) {
    const rows = [...this.model.getRows()];
    rows[this.index] = row;
    this.model.setRows(rows);
  }
  executeDo() { this.put(this.after); }
  executeUndo() { this.put(this.before); }
  toString() { return `Edit ${this.before.symbol}`; }
}