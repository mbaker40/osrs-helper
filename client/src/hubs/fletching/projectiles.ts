/** What one set of projectiles costs and brings in. Pure: no React, no store. */
import { buyCost, profitOf, saleValue, type TradeItem } from './trade';

export interface SetFigures {
  xpEach: number;
  cost: number | null;
  value: number | null;
  profit: number | null;
  /** Negative when a set loses money. */
  profitPerXp: number | null;
}

export function setFigures(p: {
  xpPerSet: number;
  inputs: readonly TradeItem[];
  output: TradeItem;
}): SetFigures {
  const cost = buyCost(p.inputs);
  const value = saleValue(p.output);
  const profit = profitOf(value, cost);
  return {
    xpEach: p.xpPerSet / p.output.quantity,
    cost,
    value,
    profit,
    profitPerXp: profit == null ? null : profit / p.xpPerSet,
  };
}
