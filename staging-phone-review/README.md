# GameN match-screen review, 2 December

The combined application was built from `43d8b62d6a973d303e770095975611b969b8a0b9`. All 21 synthetic interaction checks passed at each requested iPhone size under seven staging headers. The images use desktop Chromium phone emulation and synthetic players. [Five approved room drawings in the native phone and shared display](rooms/README.md) contains the separate lit, dark and historical comparisons.

[Screen evidence and image hashes](captures.json)

| State | Comparison part | 390 × 844 | 402 × 742 | 430 × 932 |
| --- | --- | --- | --- | --- |
| Eligible voter with no offer | `jail-ballot` | [PNG](vote-eligible-waiting-390x844.png) | [PNG](vote-eligible-waiting-402x742.png) | [PNG](vote-eligible-waiting-430x932.png) |
| Sheet 36 watching with the same round button | `jail-ballot` | [PNG](vote-watch-sheet-36-390x844.png) | [PNG](vote-watch-sheet-36-402x742.png) | [PNG](vote-watch-sheet-36-430x932.png) |
| Vote refusal and retained pick | `jail-ballot` | [PNG](vote-refusal-390x844.png) | [PNG](vote-refusal-402x742.png) | [PNG](vote-refusal-430x932.png) |
| Confirmed closed ballot | `jail-ballot` | [PNG](vote-confirmed-closed-390x844.png) | [PNG](vote-confirmed-closed-402x742.png) | [PNG](vote-confirmed-closed-430x932.png) |
| Appoint refusal and retained pick | `appointment` | [PNG](office-appoint-refusal-390x844.png) | [PNG](office-appoint-refusal-402x742.png) | [PNG](office-appoint-refusal-430x932.png) |
| Block refusal and retained pick | `block` | [PNG](office-block-refusal-390x844.png) | [PNG](office-block-refusal-402x742.png) | [PNG](office-block-refusal-430x932.png) |
| Role guide | `card` | [PNG](card-guide-390x844.png) | [PNG](card-guide-402x742.png) | [PNG](card-guide-430x932.png) |
| Hacker file in Resources | `card` | [PNG](card-resources-library-390x844.png) | [PNG](card-resources-library-402x742.png) | [PNG](card-resources-library-430x932.png) |
| Doctor’s injection count | `card` | [PNG](card-resources-injections-390x844.png) | [PNG](card-resources-injections-402x742.png) | [PNG](card-resources-injections-430x932.png) |
| Engineer’s Knowledge capture line | `card` | [PNG](card-engineer-knowledge-390x844.png) | [PNG](card-engineer-knowledge-402x742.png) | [PNG](card-engineer-knowledge-430x932.png) |
| Engineer waiting for the game to confirm | `registered` | [PNG](engineer-registered-wait-390x844.png) | [PNG](engineer-registered-wait-402x742.png) | [PNG](engineer-registered-wait-430x932.png) |
| Three captured players | `registered` | [PNG](engineer-capture-three-390x844.png) | [PNG](engineer-capture-three-402x742.png) | [PNG](engineer-capture-three-430x932.png) |
| Empty capture | `registered` | [PNG](engineer-capture-empty-390x844.png) | [PNG](engineer-capture-empty-402x742.png) | [PNG](engineer-capture-empty-430x932.png) |
| Clone timeline wording | `clone` | [PNG](clone-wording-390x844.png) | [PNG](clone-wording-402x742.png) | [PNG](clone-wording-430x932.png) |
| Scan refusal wording | `scan` | [PNG](scan-other-refusal-390x844.png) | [PNG](scan-other-refusal-402x742.png) | [PNG](scan-other-refusal-430x932.png) |
| Scan pending the authorized result | `scan` | [PNG](scan-pending-390x844.png) | [PNG](scan-pending-402x742.png) | [PNG](scan-pending-430x932.png) |
| Authorized Scan result | `scan` | [PNG](scan-result-390x844.png) | [PNG](scan-result-402x742.png) | [PNG](scan-result-430x932.png) |
| Code pending in Blackout | `code` | [PNG](code-pending-in-blackout-390x844.png) | [PNG](code-pending-in-blackout-402x742.png) | [PNG](code-pending-in-blackout-430x932.png) |
| Authorized Code result in Blackout | `code` | [PNG](code-result-in-blackout-390x844.png) | [PNG](code-result-in-blackout-402x742.png) | [PNG](code-result-in-blackout-430x932.png) |
| Hospital control before and after the phase expires | `hospital` | [Before](hospital-before-expiry-390x844.png) · [After](hospital-expired-390x844.png) | [Before](hospital-before-expiry-402x742.png) · [After](hospital-expired-402x742.png) | [Before](hospital-before-expiry-430x932.png) · [After](hospital-expired-430x932.png) |
| Authorized end-of-match Roles | `end` | [PNG](end-roles-390x844.png) | [PNG](end-roles-402x742.png) | [PNG](end-roles-430x932.png) |

## Designer sheet and application pairs

The comparison tool supports 390 × 844 and 430 × 932. The interaction table also covers 402 × 742.

### 390 px

| Part | Sheet | Native app |
| --- | --- | --- |
| Hospital | [Designer](pairs-390/img/hospital-pack.jpg) | [Game](pairs-390/img/hospital-build.jpg) |
| After Register | [Designer](pairs-390/img/registered-pack.jpg) | [Game](pairs-390/img/registered-build.jpg) |
| Hacker: Scan | [Designer](pairs-390/img/scan-pack.jpg) | [Game](pairs-390/img/scan-build.jpg) |
| Hacker: final Code | [Designer](pairs-390/img/code-pack.jpg) | [Game](pairs-390/img/code-build.jpg) |
| Alien: Clone | [Designer](pairs-390/img/clone-pack.jpg) | [Game](pairs-390/img/clone-build.jpg) |
| Card | [Designer](pairs-390/img/card-pack.jpg) | [Game](pairs-390/img/card-build.jpg) |
| Jail vote | [Designer](pairs-390/img/jail-ballot-pack.jpg) | [Game](pairs-390/img/jail-ballot-build.jpg) |
| Officer appointment | [Designer](pairs-390/img/appointment-pack.jpg) | [Game](pairs-390/img/appointment-build.jpg) |
| Officer’s block | [Designer](pairs-390/img/block-pack.jpg) | [Game](pairs-390/img/block-build.jpg) |
| End of the match | [Designer](pairs-390/img/end-pack.jpg) | [Game](pairs-390/img/end-build.jpg) |

[Comparison report](pairs-390/compare.json)

### 430 px

| Part | Sheet | Native app |
| --- | --- | --- |
| Hospital | [Designer](pairs-430/img/hospital-pack.jpg) | [Game](pairs-430/img/hospital-build.jpg) |
| After Register | [Designer](pairs-430/img/registered-pack.jpg) | [Game](pairs-430/img/registered-build.jpg) |
| Hacker: Scan | [Designer](pairs-430/img/scan-pack.jpg) | [Game](pairs-430/img/scan-build.jpg) |
| Hacker: final Code | [Designer](pairs-430/img/code-pack.jpg) | [Game](pairs-430/img/code-build.jpg) |
| Alien: Clone | [Designer](pairs-430/img/clone-pack.jpg) | [Game](pairs-430/img/clone-build.jpg) |
| Card | [Designer](pairs-430/img/card-pack.jpg) | [Game](pairs-430/img/card-build.jpg) |
| Jail vote | [Designer](pairs-430/img/jail-ballot-pack.jpg) | [Game](pairs-430/img/jail-ballot-build.jpg) |
| Officer appointment | [Designer](pairs-430/img/appointment-pack.jpg) | [Game](pairs-430/img/appointment-build.jpg) |
| Officer’s block | [Designer](pairs-430/img/block-pack.jpg) | [Game](pairs-430/img/block-build.jpg) |
| End of the match | [Designer](pairs-430/img/end-pack.jpg) | [Game](pairs-430/img/end-build.jpg) |

[Comparison report](pairs-430/compare.json)

[All 21 match states on the new room release](room-release-screens/README.md)

[Final three-size match comparisons and room lifecycle checks](verified-release/README.md)
