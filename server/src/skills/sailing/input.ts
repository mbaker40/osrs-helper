import type { Account, PlanInput } from './logic/plan.js';

type Maybe<T> = T | null | undefined;

/** The GraphQL `SailingPlanInput`, as it arrives: optional fields may be absent or null. */
export interface SailingPlanArgs {
  sailing: number;
  construction: number;
  done: readonly string[];
  account: { readonly [key: string]: Maybe<boolean | number> };
  lookahead?: Maybe<number>;
}

/** Copies only the flags and counters the planner reads; anything else in the object is dropped. */
function toAccount(account: SailingPlanArgs['account']): Account {
  const out: Account = {};
  for (const [key, value] of Object.entries(account)) {
    if (typeof value === 'boolean' || typeof value === 'number') out[key] = value;
  }
  return out;
}

/** GraphQL input to the planner's input, field by field. */
export function toPlanInput(args: SailingPlanArgs): PlanInput {
  return {
    sailing: args.sailing,
    construction: args.construction,
    done: [...args.done],
    account: toAccount(args.account),
    lookahead: args.lookahead ?? null,
  };
}
