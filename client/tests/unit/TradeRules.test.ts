import { describe, expect, it } from 'vitest';
import { checkBuy, checkSell, estimateTotal, newAverageCost, STARTING_CASH, totalReturn, validateShares } from '../../src/lib/TradeRules';

describe('trading rules', () => {
  it('accepts only positive whole shares and rounds estimated cost to cents', () => {
    expect(validateShares(0)).toContain('whole number');
    expect(validateShares(1.5)).toContain('whole number');
    expect(validateShares(2)).toBeNull();
    expect(estimateTotal(3, 10.105)).toBe(30.32);
  });

  it('checks cash and holdings limits and calculates average cost and return', () => {
    expect(checkBuy(100, 101)).toContain('Not enough cash');
    expect(checkBuy(101, 101)).toBeNull();
    expect(checkSell(2, 3)).toContain('only own 2');
    expect(newAverageCost(2, 10, 2, 20)).toBe(15);
    expect(totalReturn(STARTING_CASH)).toBe(0);
  });
});
