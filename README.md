# osrs-helper

A personal Old School RuneScape helper. The first tool is a **Sailing planner**: enter your levels (or fetch them from the Hiscores) and it tells you what to train, what to build on each boat, which crew to use, what to buy, and how long it'll take to reach your next goal.

- `client/` — React + Vite + TypeScript, Mantine UI, Apollo Client
- `server/` — Apollo Server + TypeScript; talks to the OSRS Hiscores, the OSRS Wiki prices API and the OSRS Wiki's structured recipe data

## Getting started

Needs Node 26+ and pnpm 10.

```bash
pnpm install
pnpm dev          # server on :4000, app on http://localhost:5173
```

The app proxies `/graphql` to the server in development, so there's no CORS setup. Copy `server/.env.example` to `server/.env` to change the port or the User-Agent sent to the wiki.

## Scripts

| Command                     | What it does                                                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                  | Runs server and client together                                                                                                                     |
| `pnpm build`                | Type-checks and builds both packages                                                                                                                |
| `pnpm test`                 | Vitest in both packages                                                                                                                             |
| `pnpm lint` / `pnpm format` | ESLint / Prettier                                                                                                                                   |
| `pnpm codegen`              | Regenerates TypeScript types from `server/src/schema.graphql` (run after any schema or query change)                                                |
| `pnpm check-data`           | Compares the hand-maintained data with the live wiki and GE item names; exits non-zero on differences. Add `-- --verbose` to list every wiki recipe |

## How it fits together

```
Browser (progress in localStorage)
   │  plan(input: levels + ticks + account)
   ▼
Apollo Server ── buildPlan() ── curated data (server/src/data)
   ├── HiscoresSource → secure.runescape.com index_lite.json   (cached 5 min)
   ├── PricesSource   → prices.runescape.wiki /mapping, /latest (24 h / 60 s)
   └── WikiSource     → oldschool.runescape.wiki Bucket API     (6 h)
```

- **Progress lives in the browser.** Profiles (one per OSRS account), levels, goals and ticks are saved in `localStorage` under `osrs-helper:v2`; a `v1` save from the Sailing-only planner is migrated on first load and left in place. Settings → _Back up_ gives an `OSRSH2:` code you can paste on another device (`OSRSH1:` codes still import). If you change the saved shape, bump `version` and add a migration in `client/src/state/store.ts`.
- **The server is stateless.** The client sends its ticks with every `plan` query; `buildPlan()` in `server/src/logic/plan.ts` is a pure function, which keeps it easy to test.
- **Ticks drive the plan.** Check ids look like `skiff-helm-3` (boat, part, tier) or `sloopA-salv` (facility). A higher built tier counts for lower requirements, and a gale catcher counts as a wind catcher. These ids are stored in people's browsers, so never rename them.

## Where the data comes from

| Data                                                       | Source                                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Levels and XP                                              | OSRS Hiscores (unranked skills are left as typed)                                    |
| GE prices                                                  | OSRS Wiki real-time prices API, latest instant-buy price                             |
| Boat part and facility levels and materials                | OSRS Wiki `recipe` bucket, per boat type; `server/src/data/parts.ts` is the fallback |
| Training methods, XP rates, crew strategy, quests, unlocks | Hand-maintained in `server/src/data/` (the wiki has no structured data for these)    |

After a game update:

1. Run `pnpm check-data`. Part and facility differences show up there.
2. Re-read the wiki pages listed in `server/src/data/meta.ts` for the training recommendations, update `training.ts` / `world.ts`, and bump `lastChecked`.

The wiki asks API users to send a descriptive User-Agent; set `OSRS_HELPER_USER_AGENT` if you fork this.

## Client

- **Shell and routes** are in `client/src/app/` (`router.tsx`, `RootLayout.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `CommandPalette.tsx`): `/` and `/player/*` for the player, `/skills/:skillId/:tab?` for a skill hub, `/ge` and `/ge/item/:itemId` for the Grand Exchange, `/settings`. Pages are in `client/src/pages/`; add one to `router.tsx` and `app/navigation.ts`.
- **Skill hubs** share `client/src/hubs/SkillHubPage.tsx`. Standard tabs are in `hubs/tabs/`; a skill's unique tabs are registered in `hubs/registry.ts`. Every tab gets `{ hub, profile }` (`HubTabProps` in `hubs/types.ts`).
- **Shared primitives** (`Panel`, `PageHeader`, `StatTile`, `ProgressBar`, `DataTable`, `EmptyState`, `ErrorState`, `SkillIcon`, `Gp`, `Level`, `WikiLink`) are in `client/src/components/`.

## Design

A refined take on the classic game interface: warm stone surfaces, parchment text, gold lettering, dark only. Headings, navigation, tabs, buttons and big numbers use the game's pixel font, RuneScape UF (self-hosted in `client/src/fonts`), only at 16, 32 and 48px; tables, body copy and inputs use the system sans at 14/20 with tabular figures. Tokens (colour tiers, spacing, type, radii) are CSS custom properties in `client/src/theme/tokens.css`; `client/src/theme/theme.ts` maps Mantine onto them. `tokens.test.ts` asserts the contrast ratios (text 4.5:1, UI marks 3:1), so change colours there and run the tests.
