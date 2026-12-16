---
name: new-skill-hub
description: Create or refresh the hub page for one Old School RuneScape skill in osrs-helper. Use when asked to "add a <skill> hub", "create a hub for <skill>", "build the <skill> page", "refresh <skill> data", "regenerate the <skill> guide", or "add a <name> tab to <skill>".
---

# new-skill-hub

Builds one skill hub end to end: a deterministic Wiki snapshot, three researched training
tracks, optional unique tabs, verification, and a commit on a new branch.

The rule for the whole skill: **scripts produce data, you produce only what no source
provides.** Never hand-write or hand-edit anything a script generates. Never put numbers in
editorial files that you did not read on a source page during this run.

Read `CLAUDE.md` at the repo root first for the hub conventions.

## 0. Work out the mode

| The user asked for                                               | Mode              | Steps                                                 |
| ---------------------------------------------------------------- | ----------------- | ----------------------------------------------------- |
| A hub for a skill that has no `server/data/skills/<id>/hub.json` | **create**        | 1 to 7                                                |
| A hub that already exists, or "refresh"                          | **refresh**       | 1, 6, 7. Do not touch `guide.json` or `methods.json`. |
| "Regenerate / rewrite the guide" for an existing hub             | **rewrite guide** | 2 (or 3), 6, 7                                        |
| "Add a <name> tab to <skill>"                                    | **add tab**       | 4, 5, 6, 7                                            |

The skill id is the lowercase name from `SKILL_IDS` in `server/src/snapshots/types.ts`
(`runecraft`, not `runecrafting`). If the name is not one of the 24, stop and say so.

Start from a clean tree on a new branch: `git switch -c hub/<id>` from the default branch
(or from the branch that holds the hub code, if the default branch does not have it yet). If
the tree is dirty, stop and ask.

## 1. Run the generator (deterministic)

```bash
pnpm sync:skill <id>
```

It fetches the Wiki `recipe` bucket and `Module:Skill calc/<Skill>`, validates, and writes
`server/data/skills/<id>/actions.json` and `hub.json`. It prints row counts and how many items
had no Grand Exchange id.

- If it exits non-zero, read the error, fix the script only if the Wiki schema changed or
  it meets a Wiki convention it does not know (for example `-1` for "no XP"), add a test, and
  re-run. Do not write the snapshot by hand.
- If `server/data/shared/quests.json` is older than 30 days, also run `pnpm sync:shared`.
- Open `hub.json`. `variant` is `standard` or `combat`; that decides step 2 or 3.

## 2. Standard hubs: write the three training tracks

Write `server/data/skills/<id>/guide.json` (shape: `GuideSnapshot` in
`server/src/snapshots/types.ts`). Three tracks, each covering levels 1 to 99 with no gaps or
overlaps:

- `fast`: highest XP/hr a normal player can sustain. Not tick manipulation unless it is the
  standard method.
- `afk`: lowest attention; say so when a band has no real AFK option by repeating the best
  low-effort one.
- `profit`: methods that make money or break even while still giving reasonable XP.

Plus an optional fourth track, `tick`: tick-manipulation methods (1t, 1.5t, 2t, 3t) kept out
of `fast`. The What next page lets them compete only when the player switches tick
manipulation on, and the hub shows a Tick track only when it has rows. Unlike the others it
may have gaps: list only bands where the Wiki or Wise Old Man names a tick method and states
its XP/hr (no row without a rate). Bands still run upward without overlapping, at most 10.
Sources: the tick bands of the Wise Old Man rates that step 2 below skips, and every method
the Wiki training guide calls tick manipulation (1-tick, 3-tick, "tick manip."). Where both
give one for a level, use the Wiki's per-level table. Leave out methods the guide only calls
tick-precise, and ones that need a second account. Omit `tick` when the skill has none.

Sources, in this order of trust:

1. `actions.json` for level requirements and method names. A method named in a step must be
   doable at `fromLevel` according to the snapshot.
2. Wise Old Man rates for the fast track's XP/hr:
   `https://api.wiseoldman.net/v2/efficiency/rates?metric=ehp&type=main` (send a descriptive
   User-Agent). Its bands are in XP (`startExp`); convert to levels with `levelForXp` in
   `server/src/xp.ts`, rounding a boundary down. Use a band only when its description is not
   a tick-manipulation method (1t, 2t, 3t), not "Quests", and does not start at 99. The fast
   track uses Wise Old Man's method for a band even when the Wiki lists a faster one; say in
   your final report when it does. If the quest row ends below the next band's start, extend
   that band's method down to the quest row's `toLevel` and set `estimated: true`.
3. The Wiki training guide named in `hub.json.wikiTrainingPage` for everything Wise Old Man
   does not cover, and for AFK methods.
4. `server/data/shared/moneymakers.json` to find profit methods for the skill and their
   `wikiGpPerHour`; open the guide's rendered Wiki page for its XP/hr. The raw wikitext of
   those pages has price templates, not numbers.

Band layout:

- Bands share boundaries: `1-15`, `15-30`, ... The first starts at 1, the last ends at 99.
- A one-level band is not allowed, and a band never starts at a boosted level: use the
  unboosted level from `actions.json`.
- At most 10 steps per track. When merging, keep the method that is available at `fromLevel`,
  never two methods in one row, and spend rows on the higher levels where the hours are.
- If the skill is locked behind a quest (Herblore), row 1 is that quest.
- Early levels are usually fastest by quest XP: make that one row with the quests in
  `requirements`, null rates, and the Wiki guide as `sourceUrl`.
- A band with no real AFK option, or no profitable method, repeats the best fallback and says
  so in `notes`.

Rules for every step:

- `method`: what to do, at most 8 words. Tick manipulation is never used in any track.
- `notes`: at most one sentence, only what the player must know to start (location, key
  item). No history, no alternatives, no hedging. Avoid abbreviations with full stops.
- `requirements`: quests, other-skill levels, and items without which the method or its
  quoted rate does not work. Empty array if none.
- `xpPerHourLow` / `xpPerHourHigh`: read from a source this run, or both `null`. Never
  invented. If the Wise Old Man rate falls inside the range on the method's own Wiki page,
  quote the Wiki range; if outside, use the union and set `estimated: true`.
- `gpPerHour`: the figure on `sourceUrl`, or GP/XP times XP/hr when the page gives only
  those (then `estimated: true`), or `null`. Negative when the method costs money.
- `estimated`:
  - `false` when the figures are quoted directly from `sourceUrl`, and when all figures are
    `null`.
  - `true` when sources disagree by more than 2% (use the range), when the source's rate
    assumes a higher level than `fromLevel` (say so in `notes`), when the Wiki contradicts
    itself, or when you derived the figure.
  - A GP difference caused by live prices is not a disagreement.
- `sourceUrl`: one page. The page that gave `gpPerHour` if set, otherwise the page that gave
  the XP/hr, otherwise the page describing the method.
- `writtenAt`: today's date (ISO).

The Wiki guide is long. Your output is the opposite: the player should be able to read a track
in under a minute.

## 3. Combat hubs: write the method table

For `variant: combat`, write `server/data/skills/<id>/methods.json` (`MethodsSnapshot`). The
point of this table is to cover what the Wiki's per-skill pages do not: **every practical way
to gain XP in this skill, including cross-style methods.** For Defence that means, for
example, bursting or barraging on defensive casting, chinchompas on long range, defensive
melee at each of the usual AFK spots, and Slayer on a defensive style.

Research each candidate on its own Wiki page and its `/Strategies` subpage, plus the melee,
Magic and Ranged training guides (where bursting and chinning rates are stated). Read
computed values from the rendered page, not raw wikitext.

Rows:

- One row per method per meaningful gear or level tier, at most 24 rows. One-off or trivial
  XP sources (dummies, guild minigames) share one row.
- `style`: how the XP is earned ("Burst, defensive casting", "Chinchompas, long range").
- `trains`: every skill that gains XP, this hub's skill first.
- `fromLevel`: the lowest level **in this hub's skill** at which the source recommends or
  allows the method. If it gives none, use 1. A gate in another skill (Ranged 65, Magic 70,
  Prayer 43), a combat level or a quest goes in `requirements`, never in `fromLevel`.
- `attention`: `afk`, `low`, `medium` or `high`.
- `notes`, `requirements`, `gpPerHour`, `estimated` and `sourceUrl` follow step 2's rules.

Rates:

- XP per damage (Wiki "Combat Options"): accurate, aggressive and defensive melee give 4 to
  Attack, Strength or Defence; controlled gives 1.33 to each of the three; ranged long range
  gives 2 Ranged and 2 Defence; standard casting gives 2 Magic per damage plus the spell's
  base XP, defensive autocast gives 1.33 Magic and 1 Defence per damage plus the base XP. All
  give 1.33 Hitpoints as well.
- When a page has its own column for the converted style (Maniacal monkey/Strategies has
  Defence XP/hr for defensive bursting and barraging), quote it: `estimated: false`.
- Long range also slows the weapon, so Defence is not half the rapid Ranged rate. For
  chinchompas use the Wiki's stated share (37.5% of the Medium fuse Ranged rate, on Maniacal
  monkey/Strategies). For other ranged weapons leave the rate `null` unless a page states the
  long range rate.
- Defensive autocast with no Defence column: Defence XP/hr = (standard Magic XP/hr minus base
  spell XP times casts per hour) divided by 2, with the casts per hour read from a Wiki page.
- Defence level does not change XP/hr; a rate's "assumes level N" refers to the offensive
  stats. Put those in `requirements` and set `estimated: true` only when the row's
  requirements are lower than the stats the rate assumes.
- A Wiki "melee XP/hr" figure is the trained skill's XP, excluding Hitpoints. On accurate,
  aggressive or defensive it is a direct quote (`estimated: false`). Converted to another
  style it is `estimated: true`, with the conversion named in `notes`.
- Check the Wiki's "Weapons/Categories" for whether the weapon has the style at all
  (halberds have no accurate style).
- "X or more" and "up to X": set both bounds to X and say which in `notes`.
- Reward-currency methods (Pest Control, Soul Wars): games per hour times currency per game
  times XP per unit at the level, each read from the Wiki; `estimated: true`, assumptions in
  `notes`, one row per tier.
- Read Wise Old Man's bands for the skill. A band that names a method (Defence: "Chinning in
  Kruk's Dungeon") applies to the matching row by step 2's union rule. A band that is Slayer
  bonus XP (Attack, Strength) is not a method: use it only for the Slayer bonus ratio.
- If neither the Wiki nor WOM states a rate, leave both bounds `null`. Do not use third-party
  guide sites, and do not guess. Say in your final report which core methods have no sourced
  rate.

Then write `guide.json` from the table's rows. For each track pick rows in ascending
`fromLevel`; a step runs from the previous step's `toLevel` (1 for the first) to the next
chosen row's `fromLevel`, and the last ends at 99. A quest step ends at the level the source
says those quests reach, and the next step starts there.

- `fast`: the highest stated XP/hr available at that level.
- `afk`: rows with `attention: afk`.
- `profit`: rows whose source states profit or break-even; repeat the fast step where none
  exists and say so in `notes`.
- `tick`: rows that are tick manipulation, fastest per level; a band's low rate is the
  source's figure at `fromLevel` and its high rate the figure at `toLevel` (or the last one
  stated inside the band).

Copy requirements, rates, `estimated` and `sourceUrl` from the row unchanged. A row with null
rates may be a step.

## 4. Propose unique tabs, then wait

Every hub has the standard tabs. A unique tab is something only this skill needs (Sailing:
Boats, Crew, Shopping; Farming: patches and growth timers; Slayer: masters and task weights).

1. Look for structured Wiki data that could back a tab: list buckets with
   `pnpm --filter server exec tsx scripts/list-buckets.ts <search>` and check the skill's
   infobox and calculator modules.
2. Propose one to three tabs with AskUserQuestion (multi-select). For each: its name, what the
   player does with it, and the exact data source. Include "None for now".
3. Build only what the user picks. A tab with no structured source may still be proposed, but
   say plainly that its data would be researched and hand-maintained.

In **refresh** mode, skip this step.

## 5. Build a unique tab

For each approved tab:

1. Data: find the most structured Wiki source that exists (a bucket, a `{{...}}` table
   template, a category) before considering hand-maintained rows. Add
   `server/scripts/sync-<id>.ts` with pure parsing in `server/scripts/lib/<id>.ts` and tests
   from real responses, wire `sync:<id>` in both `package.json` files, and add a snapshot type
   in `server/src/snapshots/types.ts`. One script per skill writes one
   `server/data/skills/<id>/<tab>.json` per approved tab, validates before writing and leaves
   the old files on failure. If a bucket has the rows but drops structure the tab needs
   (section headings, footnotes), parse the page and use the bucket as a cross-check that
   fails the sync on a mismatch. The script may read the skill's `actions.json`; fail with
   "run `pnpm sync:skill <id>` first" if it is missing. Add loaders to `load.ts`, `SnapshotLoaders`, `server/src/index.ts` and
   `server/test/helpers.ts`, and list the snapshot in `listSnapshots`. Expose it in
   `server/src/schema.graphql` as a field on a `<Skill>Hub` type returned by one `<skill>Hub`
   query (`defenceHub { armour milestones }`); a tab that needs player input takes an input
   argument as `sailingPlan` does. Add the resolver, then run `pnpm codegen`. Prices are
   joined live in a resolver, never stored.
2. UI: `client/src/hubs/<id>/<Tab>Tab.tsx`, default export, props `HubTabProps`. Use the shared
   primitives in `client/src/components/` (`Panel`, `DataTable`, `StatTile`, `ProgressBar`,
   `EmptyState`, `ErrorState`). Do not add colours, spacing or font sizes outside
   `client/src/theme/tokens.css`.
3. Register it: append to the skill's array at the `// hub-registry:insert` marker in
   `client/src/hubs/registry.ts`. The tab's sync script adds its `{ id, label }` to
   `uniqueTabs` in `hub.json`; do not edit `hub.json` by hand, and check that
   `pnpm sync:skill <id>` keeps the entry.
4. Add ticks only when they record something the level or the Hiscores cannot. They go in
   the profile's `done.<skillId>` map through `setSkillTick`. Never rename an id that has
   shipped.

## 6. Verify

Run all of these and fix what fails. Do not commit on a red check.

```bash
pnpm validate:editorial <id>   # needs hub.json; combat hubs need both guide.json and methods.json
pnpm codegen
pnpm typecheck
pnpm lint
pnpm test
pnpm format:check
```

Then start the app with `pnpm dev` (or reuse a running one), open
`http://localhost:5173/skills/<id>` in the browser and check every tab:

- Overview shows the profile's level and the three tracks' current band.
- Training shows all three tracks with the current band highlighted.
- Actions (standard) lists rows with levels, XP and GP per XP; Methods (combat) lists the
  method table.
- Quests, Money makers and History render data or a clear empty state.
- Each unique tab renders; if it has ticks, they persist across a reload.
- No console errors. Check once at 390px wide (a custom size; the mobile preset is 375).

Stop only the dev server you started.

## 7. Commit and report

Commit on `hub/<id>` (do not push, do not open a PR unless asked):

```
Add <Skill> hub

- actions: <n> rows (<r> recipe, <c> calculator), <u> without a GE id
- guide: <f>/<a>/<p> steps (fast/afk/profit), <e> estimated
- unique tabs: <list or none>
- sources: <urls>
```

Then tell the user, briefly: what was generated, which numbers are estimates, anything you
could not source, and the branch name.

## Things that go wrong

- **Wiki blocks the request**: the scripts send a descriptive User-Agent. If you fetch
  anything yourself, do the same; default library agents are rejected.
- **WikiSync**: never use `sync.runescape.wiki`. The Wiki forbids third-party use.
- **Skill has no calculator module and few recipes**: that is the combat path, not an error.
- **A step's method is not in `actions.json`**: fine for activities the Wiki does not model
  (minigames, bosses), but then `sourceUrl` must be the page describing it.
- **Rates disagree between sources**: use the range and set `estimated: true`.
