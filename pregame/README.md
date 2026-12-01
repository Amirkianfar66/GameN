# PR 341 phone evidence

Reviewed candidate `7f3d57e409801fd7c051c2ce0e69aae7b8e8c193`. Desktop Chromium 158.0.8127.37 with synthetic inputs. 14 states were checked at each phone size.

- [390 × 844 side-by-side](390.md)
- [430 × 932 side-by-side](430.md)
- [Per-screen files, checksums, actual header values, responses and policy diagnostics](compare.json)
- [Build inputs and artwork provenance](review-provenance.json)

26 of the 28 images have an exact part in the #223 design catalog to put beside them. The others supplement the catalog. The two sides can show different synthetic people or film frames.

The native documents, scripts and all observed same-origin responses carried the seven hosting headers from `b70d3b26`. Every native screenshot rendered its specified state. The browser reported the known caught Zod eval capability probe on each load and no other policy violation. No HTTP, request or uncaught application errors occurred in the successful capture runs.

The role-card, live role-film, Ready and live boarding states exercise the Food 1.4 / design-0.9.0 tuple. The additional Food images were served from the verified hosted static artifact. Their bytes match the default and opt-in artifacts and the Step 1 staging artifact. The rest of the harness emulates the documented scenario tuples.

The review build was emitted at `9a0474b8c37e03bb887a8b19b0ba6ba0452aaf70`. All 260 recorded inputs match the reviewed head, including the built workspace JavaScript. All 30 generated artwork files match both hosted release artifacts byte for byte. `compare.json` identifies the 33 served harness files. Physical phones, Safari and assistive technology have separate checks.
