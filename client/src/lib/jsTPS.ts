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
    this.stack.splice(this.top); 
    this.stack.push(t);
    this.top = this.stack.length;
    t.executeDo();
    this.changed();
  }
  undoTransaction(): void {
    if (!this.hasTransactionToUndo()) return;
    this.top--;
    this.stack[this.top].executeUndo();
    this.changed();
  }
  doTransaction(): void {           
    if (!this.hasTransactionToDo()) return;
    this.stack[this.top].executeDo();
    this.top++;
    this.changed();
  }
  hasTransactionToUndo(): boolean { return this.top > 0; }
  hasTransactionToDo(): boolean { return this.top < this.stack.length; }
  clearAllTransactions(): void {
    this.stack = [];
    this.top = 0;
    this.changed();
  }
  subscribe(f: () => void): () => void {
    this.listeners.push(f);
    return () => { this.listeners = this.listeners.filter(x => x !== f); };
  }
  private changed() { this.listeners.forEach(f => f()); }

  toString(): string { return `${this.top}/${this.stack.length}`; }
}