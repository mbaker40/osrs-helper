# osrs-helper export (RuneLite plugin)

Copies your quest and achievement diary completion as JSON. Paste it into osrs-helper on the
Quests page with **Import from RuneLite**: quests and diary tiers in the export are ticked or
unticked to match the game.

It reads only what the client already knows (quest states and the diary completion varbits)
and makes no network requests. Nothing is sent anywhere; the export goes to your clipboard.

## Run it

Needs a JDK (11 or newer).

```bash
./gradlew run      # starts RuneLite (developer mode) with the plugin loaded
./gradlew build    # compiles and runs the tests
```

Log in, open the **osrs-helper export** panel from the sidebar (a gold tick), and press
**Copy export**.

## What it exports

`PlayerExport.java` is the shape; `client/src/lib/runeliteImport.ts` reads it. A breaking
change bumps `PlayerExport.VERSION` and the importer's `EXPORT_VERSION` together.

- Quests: every entry in RuneLite's `Quest` enum with `NOT_STARTED`, `IN_PROGRESS` or
  `FINISHED`. Quests newer than the RuneLite release aren't listed and keep their manual ticks.
- Diaries: 12 areas × 4 tiers, complete when the tier's varbit is set. Karamja Easy, Medium
  and Hard use the older `ATJUN_*_DONE` flags.
