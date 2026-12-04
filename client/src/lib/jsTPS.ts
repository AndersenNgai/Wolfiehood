// jsTPS: undo / redo for the list editor (COMMAND pattern). Same idea as the HW jsTPS.
//   stack = [ add, edit, move ]   top = 3  -> undo -> top = 2 -> redo -> top = 3
//   a NEW transaction after an undo throws away everything above top.

export interface Transaction {
  executeDo(): void;
  executeUndo(): void;
  toString(): string;
}

export class jsTPS {
  private stack: Transaction[] = [];
  private top = 0;
  private listeners: (() => void)[] = [];

  addTransaction(t: Transaction): void {
    // TODO: cut stack at top, push t, top = length, t.executeDo(), changed()
    void t;
  }
  undoTransaction(): void {
    // TODO: if nothing to undo return; top--; stack[top].executeUndo(); changed()
  }
  doTransaction(): void {
    // TODO (redo): if nothing to redo return; stack[top].executeDo(); top++; changed()
  }
  hasTransactionToUndo(): boolean { return false; /* TODO */ }
  hasTransactionToDo(): boolean { return false; /* TODO */ }
  clearAllTransactions(): void {
    // TODO: empty stack, top = 0, changed()
  }

  /** React subscribes so the Undo / Redo buttons re-render. Returns an "unsubscribe" function. */
  subscribe(f: () => void): () => void {
    this.listeners.push(f);
    return () => { this.listeners = this.listeners.filter(x => x !== f); };
  }
  private changed() { this.listeners.forEach(f => f()); }

  toString(): string { return `${this.top}/${this.stack.length}`; }
}