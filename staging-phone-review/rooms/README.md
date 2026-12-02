# Approved room drawings in the native game

The combined native build at `164db714138ed1ba88661c8806b4ac00c39f7ee2` used Integration’s exact `design-0.10.0` registry and stylesheet. The 21 synthetic Chromium checks produced 38 captures. All seven response headers received by Chromium matched staging. [Capture hashes and checks](captures.json)

| Phone Room | 390 × 844 | 402 × 742 | 430 × 932 |
| --- | --- | --- | --- |
| Room A | [Lit](phone-room-a-lit-390x844.png) · [Dark](phone-room-a-dark-390x844.png) | [Lit](phone-room-a-lit-402x742.png) · [Dark](phone-room-a-dark-402x742.png) | [Lit](phone-room-a-lit-430x932.png) · [Dark](phone-room-a-dark-430x932.png) |
| Room B | [Lit](phone-room-b-lit-390x844.png) · [Dark](phone-room-b-dark-390x844.png) | [Lit](phone-room-b-lit-402x742.png) · [Dark](phone-room-b-dark-402x742.png) | [Lit](phone-room-b-lit-430x932.png) · [Dark](phone-room-b-dark-430x932.png) |
| Command Room | [Lit](phone-command-room-lit-390x844.png) · [Dark](phone-command-room-dark-390x844.png) | [Lit](phone-command-room-lit-402x742.png) · [Dark](phone-command-room-dark-402x742.png) | [Lit](phone-command-room-lit-430x932.png) · [Dark](phone-command-room-dark-430x932.png) |
| Hospital | [Lit](phone-hospital-lit-390x844.png) · [Dark](phone-hospital-dark-390x844.png) | [Lit](phone-hospital-lit-402x742.png) · [Dark](phone-hospital-dark-402x742.png) | [Lit](phone-hospital-lit-430x932.png) · [Dark](phone-hospital-dark-430x932.png) |
| Jail | [Lit](phone-jail-lit-390x844.png) · [Dark](phone-jail-dark-390x844.png) | [Lit](phone-jail-lit-402x742.png) · [Dark](phone-jail-dark-402x742.png) | [Lit](phone-jail-lit-430x932.png) · [Dark](phone-jail-dark-430x932.png) |

**Phone Board** · [390 × 844](phone-room-b-board-390x844.png) · [402 × 742](phone-room-b-board-402x742.png) · [430 × 932](phone-room-b-board-430x932.png)

**Shared display** · [Lit](display-lit-1280x720.png) · [Dark](display-dark-1280x720.png) · The test decoded and matched all 18 approved exports.

**Historical framing** · [Food 0.9.0](historical-food-lit-390x844.png) · [Blackout 0.8.0](historical-blackout-lit-390x844.png) · These matched each other in Room B. The approved release used a wider frame at the same occupancy.

**Session lifecycle** · [Historical match after returning from the new release](lifecycle-historical-after-drawn-390x844.png) · The selector follows the saved release, survives a transient outage, and clears on authorization failure, return to lobby, and disposal.

The only change after this capture was the pre-game test fixture for an unregistered release at `b1468f3f`. Chromium emulated the phone viewports on desktop.
