/** What a piece of jewellery costs and earns, plain and enchanted. Pure: no React, no store. */
import { minus, received } from './money';

type Price = { low?: number | null } | null | undefined;

export interface JewelleryLike {
  name: string;
  metal: string;
  gem?: string | null;
  type: string;
  level: number;
  materialCost?: number | null;
  price?: Price;
  enchant?: {
    item: string;
    magicLevel: number;
    runeCost?: number | null;
    price?: Price;
  } | null;
}

export interface JewelleryMoney {
  /** Sale after tax. */
  value: number | null;
  profit: number | null;
  /** Sale of the enchanted item after tax. */
  enchantedValue: number | null;
  /** Materials and runes taken off the enchanted sale. */
  enchantedProfit: number | null;
}

export function jewelleryMoney(item: JewelleryLike): JewelleryMoney {
  const value = received(item.price, item.name);
  const e = item.enchant;
  const enchantedValue = e ? received(e.price, e.item) : null;
  return {
    value,
    profit: minus(value, item.materialCost),
    enchantedValue,
    enchantedProfit: minus(minus(enchantedValue, item.materialCost), e?.runeCost),
  };
}

export const ALL = 'all';
/** Filter value for plain gold and silver. */
export const NO_GEM = 'none';

export interface JewelleryFilter {
  metal: string;
  gem: string;
  type: string;
  /** Only what this Crafting level can make; null leaves everything in. */
  level: number | null;
}

export const filterJewellery = <T extends JewelleryLike>(
  items: readonly T[],
  f: JewelleryFilter,
): T[] =>
  items.filter(
    (i) =>
      (f.metal === ALL || i.metal === f.metal) &&
      (f.gem === ALL || (f.gem === NO_GEM ? i.gem == null : i.gem === f.gem)) &&
      (f.type === ALL || i.type === f.type) &&
      (f.level == null || i.level <= f.level),
  );
