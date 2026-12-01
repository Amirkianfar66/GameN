# PR 340 phone evidence

Reviewed candidate `5a63700ee84bb4e609863d7cab1fe175292eb85b`. Desktop Chromium 158.0.8127.37 with synthetic inputs. 23 states were checked at each phone size.

- [390 × 844 side-by-side](390.md)
- [430 × 932 side-by-side](430.md)
- [Per-screen files, checksums, actual header values, responses and policy diagnostics](compare.json)
- [Build inputs and artwork provenance](review-provenance.json)

26 of the 46 images have an exact part in the #223 design catalog to put beside them. The others supplement the catalog. The two sides can show different synthetic people or film frames.

The native documents, scripts and all observed same-origin responses carried the seven hosting headers from `b70d3b26`. Every native screenshot rendered its specified state. The browser reported the known caught Zod eval capability probe on each load and no other policy violation. No HTTP, request or uncaught application errors occurred in the successful capture runs.

The ballot, private Card, Code, Scan, office and terminal views use synthetic per-viewer facts. No real match or private player record was used.

The review build was emitted at `e3379c2f1d7bfbefcc77fbdeda176591af594b01`. All 256 recorded inputs match the reviewed head, including the built workspace JavaScript. All 30 generated artwork files match both hosted release artifacts byte for byte. `compare.json` identifies the 33 served harness files. Physical phones, Safari and assistive technology have separate checks.
