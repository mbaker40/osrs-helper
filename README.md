# osrs-helper

A personal Old School RuneScape helper. The first tool is a **Sailing planner**: enter your levels (or fetch them from the Hiscores) and it tells you what to train, what to build on each boat, which crew to use, what to buy, and how long it'll take to reach your next goal.

- `client/` — React + Vite + TypeScript, Mantine UI, Apollo Client
- `server/` — Apollo Server + TypeScript; talks to the OSRS Hiscores, the OSRS Wiki prices API and the OSRS Wiki's structured recipe data

## Getting started

Needs Node 22+ and pnpm 10.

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

- **Progress lives in the browser.** Ticks, levels and account settings are saved in `localStorage` under `osrs-helper:v1`. Settings → _Back up your progress_ gives a code you can paste on another device. If you change the saved shape, bump `version` and extend `migrate()` in `client/src/state/store.ts`.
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

## Design

The look nods to the classic game interface: carved-stone panels with bevelled edges, gold lettering with a hard shadow, orange tabs. Headings and controls use Pixelify Sans; anything you read closely (tables, numbers, notes) uses Source Sans 3. Numbers inside headings use the plain face too, because pixel digits are hard to tell apart. Theme tokens are in `client/src/theme.ts` and `client/src/theme.css`.
