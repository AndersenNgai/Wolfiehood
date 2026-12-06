import { DEFAULT_CASH } from '@wolfiehood/shared';
export const STARTING_CASH = DEFAULT_CASH;

export function validateShares(n: number): string | null {
  if (!Number.isInteger(n) || n <= 0) return 'Enter a whole number of shares greater than 0';
  return null;
}
export function estimateTotal(shares: number, close: number): number {
  return Math.round(shares * close * 100) / 100;
}
export function checkBuy(cash: number, total: number): string | null {
  return total > cash ? 'Not enough cash for this purchase' : null;
}
export function checkSell(held: number, shares: number): string | null {
  return shares > held ? `You only own ${held} shares` : null;
}
export function newAverageCost(oldShares: number, oldAvg: number, buyShares: number, price: number): number {
  return (oldShares * oldAvg + buyShares * price) / (oldShares + buyShares);
}
export function totalReturn(equity: number): number {
  return ((equity - STARTING_CASH) / STARTING_CASH) * 100;
}