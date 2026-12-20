# osrs-helper

A local companion app for maxing an Old School RuneScape account: a hub per skill, player
pages, and Grand Exchange pages. pnpm workspace, Node 26.

- `server/`: Apollo Server (GraphQL). Serves committed snapshots plus live Hiscores, Wiki
  prices and Wise Old Man data.
- `client/`: Vite, React 19, Mantine 9, Apollo Client, react-router.
- `runelite-plugin/`: a RuneLite plugin (Java 11, Gradle) that copies quest and diary
  completion as JSON for the Quests page's Import from RuneLite. Not part of the pnpm build.
  This folder is the source; the Plugin Hub builds it from its own repo, published with
  `git subtree split --prefix=runelite-plugin -b runelite-plugin-export`.

## Commands

```bash
pnpm dev                       # server on :4000, client on :5173
pnpm typecheck && pnpm lint && pnpm test
pnpm codegen                   # after any change to schema.graphql or a client operation
pnpm sync:skill <id>           # refresh one skill's Wiki snapshot
pnpm sync:shared               # refresh quests, diaries, money makers
pnpm sync:defence              # refresh Defence's Armour and Milestones tabs
pnpm sync:runecraft            # refresh Runecraft's Runes, Pouches and Rift rewards tabs
pnpm sync:woodcutting          # refresh Woodcutting's Axes, Forestry shop and Trees tabs
pnpm sync:hunter               # refresh Hunter's Rumours, Bird houses and Hunter areas tabs
pnpm sync:agility              # refresh Agility's Courses, Shortcuts and Sepulchre shop tabs
pnpm sync:smithing             # refresh Smithing's Blast Furnace, Giants' Foundry and Smithing table tabs
pnpm sync:cooking              # refresh Cooking's Burn levels and Healing food tabs
pnpm sync:fishing              # refresh Fishing's Fishing spots, Tempoross and Fish tabs
pnpm sync:firemaking           # refresh Firemaking's Wintertodt, Shades of Mort'ton and Log burning costs tabs
pnpm sync:construction         # refresh Construction's Mahogany Homes, House milestones and Planks and servants tabs
pnpm sync:strength             # refresh Strength's Max hit tab
pnpm sync:gear                 # refresh the gear tab shared by Strength, Ranged and Magic
pnpm sync:ranged               # refresh Ranged's Ammunition tab
pnpm sync:prayer               # refresh Prayer's Bones and altars, Prayers and Ensouled heads tabs
pnpm sync:magic                # refresh Magic's Spells and High alchemy tabs
pnpm sync:hitpoints            # refresh Hitpoints' Combat XP planner and Healing and regeneration tabs
pnpm sync:slayer               # refresh Slayer's Masters and tasks, Rewards and Points planner tabs
pnpm sync:crafting             # refresh Crafting's Jewellery, Hides and leather and Gems tabs
pnpm sync:fletching            # refresh Fletching's Bows, Projectiles and Vale Totems tabs
pnpm sync:thieving             # refresh Thieving's Pickpocketing, Stalls and chests and Pyramid Plunder tabs
pnpm sync:farming              # refresh Farming's Run setup, Crops, Patches and Tithe Farm and contracts tabs
pnpm sync:drops                # refresh the NPC drops, skilling sources and shop buy prices behind the Grand Exchange Bot watch page
pnpm sync:history              # refresh the three-year ranges, typical volumes and seasonal windows behind the Grand Exchange Watchlist page
pnpm validate:editorial [id]   # check guide.json / methods.json
```

To add or refresh a skill hub, use the `new-skill-hub` skill (`.claude/skills/new-skill-hub`).

## The one rule: generated data vs editorial data

| Kind      | Files                                                                                                 | Who writes it                                                                                                                |
| --------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Generated | `server/data/skills/<id>/actions.json`, `hub.json`, `server/data/shared/*.json`, unique-tab snapshots | Scripts in `server/scripts/` only. Never edit by hand.                                                                       |
| Editorial | `server/data/skills/<id>/guide.json`, `methods.json`                                                  | Researched and written by Claude or the owner. Never touched by a sync. Every row has a `sourceUrl` and an `estimated` flag. |
| Live      | Hiscores, prices, Wise Old Man rates and history                                                      | Fetched by the server with a TTL cache. Never stored.                                                                        |

Shapes for every snapshot are in `server/src/snapshots/types.ts`. If data cannot be sourced,
show an empty state or a Wiki link. Do not invent numbers or filler copy.

## Hubs

- Skill ids are the lowercase names in `SKILL_IDS` (`runecraft`, not `runecrafting`), in
  in-game skill-tab order.
- A hub exists once `server/data/skills/<id>/hub.json` exists. `variant` is `standard`
  (actions table and calculator) or `combat` (researched method table).
- Standard tabs live in `client/src/hubs/tabs/`. Unique tabs live in
  `client/src/hubs/<id>/<Name>Tab.tsx`, are registered at the `// hub-registry:insert` marker
  in `client/src/hubs/registry.ts`, and are listed in `hub.json` `uniqueTabs`.
- Every tab takes `HubTabProps` (`{ hub, profile }`) and has loading, empty and error states.

## Player state

All progress is in `localStorage` (`osrs-helper:v2`), per profile, in
`client/src/state/store.ts`. Per-skill ticks are `profile.done.<skillId>[id]`.
**Never rename a tick id that has shipped**; saved progress depends on it. When the store
shape changes, bump the version and add a migration with a test.

An unranked Hiscores row means the level is unknown, not level 1.

## UI

- Tokens only: colours, spacing, radii and type sizes come from
  `client/src/theme/tokens.css`. Do not add raw values in components.
- The OSRS pixel font is used only at 16, 32 and 48px, for headings, navigation, labels and
  key numbers. Tables, body text and inputs use the 14px sans with tabular figures.
- Build with the primitives in `client/src/components/` (`Panel`, `PageHeader`, `StatTile`,
  `ProgressBar`, `DataTable`, `EmptyState`, `ErrorState`, `Gp`, `Level`, `WikiLink`,
  `SkillIcon`).
- Numbers right-aligned, units in the column header. Status is never colour alone. Text is at
  least 4.5:1 (asserted in `client/src/theme/tokens.test.ts`). Targets are at least 24px.
  Check new pages at 390px wide.

## External data

- Send a descriptive `User-Agent` on every Wiki, prices and Wise Old Man request (the helpers
  do). Default library agents are blocked.
- Never use WikiSync (`sync.runescape.wiki`); the Wiki forbids third-party use. Quest and
  diary completion is ticked by hand or pasted in from our own RuneLite plugin
  (`runelite-plugin/`, read by `client/src/lib/runeliteImport.ts`). Change the export's shape
  only with a `version` bump on both sides.
- Wise Old Man allows 20 requests a minute without a key. Cache; never fan out per skill.
- Wiki text and data are CC BY-NC-SA 3.0; skill icons are Jagex's, used under fair use. Keep
  the attribution in Settings.
- Prices can exceed 32 bits: GraphQL price fields are `Float`.

## Server notes

- NodeNext modules: relative imports need a `.js` suffix.
- `server/src/schema.graphql` is the source of truth; resolver and client types are generated.
- Sailing's Boats, Crew and Shopping tabs are backed by `server/src/skills/sailing/`.
- The What next page (`/player/next`) reads the `planner` query (`server/src/hub/planner.ts`) and
  ranks it in `client/src/lib/whatNext.ts`. Run ids (`herb`, `birdhouse`, …) key saved timers in
  `profile.runs`: never rename one.
- `server/src/httpServer.ts` serves `/graphql` and, when `client/dist` exists, the built client
  from the same origin. Railway (Railpack) runs the root `build` and `start` scripts; deploy with `railway up`.
