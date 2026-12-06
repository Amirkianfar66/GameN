# Food partner timing

Open the staging Planet game with `?foodTiming=1` on both participating browsers before joining the same test room. Play normally. To measure an immediate pickup, press Hold after the briefing while a crate is in the intake. The Panel player can then use Release and Lock. The game records timing marks locally in each opted-in page. Capture each set before reloading or closing the tab.

Run this in each browser’s developer console and save the returned JSON as `winch.json` or `panel.json`.

```js
JSON.stringify(performance.getEntriesByType('mark')
  .filter(entry => entry.name.startsWith('gamen.food.'))
  .map(entry => ({...entry.detail, localMs: entry.startTime})))
```

```sh
node apps/game/dev/phone/food-partner-timing.mjs winch.json panel.json
```

The report pairs the sender’s accepted Hold with the partner’s matching authoritative lift time. Its first moving frame is the first visible animation-frame sample with at least one CSS pixel of upward movement from the resting position of the same crate. Release and Lock readiness are sampled independently. The 450 ms full lift is a game rule. `acceptedAt` uses the timestamp recorded in the accepted server receipt. The interval to the partner’s view includes persistence, delivery and client processing.

Within one device, intervals use its monotonic browser clock. Cross-device intervals use the game’s calibrated clock and report the sum of the two uncertainty bounds. Early, rejected or incomplete inputs remain in the attempt count. Collect more samples if clock uncertainty approaches the difference being compared. Record the browser, device, player count and measured round-trip time with each comparison. The proposed playtest target is a 95th percentile of 300 ms for Hold to first partner movement at about 100 ms round-trip time.

The trace keeps up to 128 marks on each page. It exports timing and action categories only. No data is sent to a diagnostics service.
