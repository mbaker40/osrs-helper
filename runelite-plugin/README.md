# osrs-helper export

A RuneLite plugin that copies your quest and achievement diary completion as JSON, so you can
import it into [osrs-helper](https://github.com/mbaker40/osrs-helper), a planner for maxing an
Old School RuneScape account.

## Use it

1. Install **osrs-helper export** from the Plugin Hub.
2. Log in, open the **osrs-helper export** panel from the sidebar (a gold tick) and press
   **Copy export**.
3. In osrs-helper, open **Quests & diaries**, press **Import from RuneLite** and paste. The
   preview shows which ticks change before you apply it.

## Privacy

The plugin reads only what your client already knows: each quest's state and the diary
completion varbits. It makes no network requests. The export goes to your clipboard and
nowhere else; you choose where to paste it.

## What it exports

```json
{
  "format": "osrs-helper/runelite-export",
  "version": 1,
  "username": "Zezima",
  "exportedAt": "2026-12-20T10:00:00Z",
  "quests": [{ "name": "Cook's Assistant", "state": "FINISHED" }],
  "diaries": [{ "area": "Ardougne", "tier": "Easy", "complete": true }]
}
```

- `quests`: every entry in RuneLite's `Quest` enum, `NOT_STARTED`, `IN_PROGRESS` or
  `FINISHED`. Quests newer than your RuneLite release aren't listed.
- `diaries`: 12 areas × 4 tiers. Karamja Easy, Medium and Hard use the game's older
  `ATJUN_*_DONE` flags.

A breaking change bumps `version`; osrs-helper's importer refuses versions it doesn't know.

## Develop

Needs JDK 11 or newer.

```bash
./gradlew build    # compile and test
./gradlew run      # start RuneLite in developer mode with the plugin loaded
```

With a Jagex Account, launch RuneLite once from the Jagex Launcher with
`--insecure-write-credentials` so the developer build can log in.

The source lives in the `runelite-plugin/` folder of osrs-helper and is published here with
`git subtree split`.

## License

BSD 2-Clause. See [LICENSE](LICENSE).
