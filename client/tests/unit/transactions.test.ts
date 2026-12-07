import { describe, expect, it } from 'vitest';
import { AddRow_Transaction, EditRow_Transaction, MoveRow_Transaction, RemoveRow_Transaction, type Row } from '../../src/lib/transactions';
import { jsTPS } from '../../src/lib/jsTPS';

const row = (symbol: string): Row => ({
  symbol,
  name: `${symbol} Inc.`,
  rating: 'BUY',
  targetPrice: null,
  note: null,
});

describe('list edit transactions', () => {
  it('supports undo, redo, and discards the redo branch after a new edit', () => {
    let rows = [row('AAA'), row('BBB')];
    const model = {
      getRows: () => rows,
      setRows: (next: Row[]) => { rows = next; },
    };
    const history = new jsTPS();

    history.addTransaction(new MoveRow_Transaction(model, 0, 1));
    history.addTransaction(new EditRow_Transaction(model, 0, { rating: 'SELL' }));
    history.undoTransaction();
    expect(rows.map(item => item.symbol)).toEqual(['BBB', 'AAA']);
    history.undoTransaction();
    expect(rows.map(item => item.symbol)).toEqual(['AAA', 'BBB']);
    history.doTransaction();
    expect(rows.map(item => item.symbol)).toEqual(['BBB', 'AAA']);
    history.addTransaction(new RemoveRow_Transaction(model, 0));
    expect(history.hasTransactionToDo()).toBe(false);
    expect(rows.map(item => item.symbol)).toEqual(['AAA']);

    history.addTransaction(new AddRow_Transaction(model, row('CCC')));
    expect(rows.map(item => item.symbol)).toEqual(['AAA', 'CCC']);
  });
});
