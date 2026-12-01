# Match-screen follow-up captures

These synthetic desktop Chromium captures show `4959bbff7f0b15180f419fb297ac110464c117e4` against approved artwork `b70d3b26`. The review build uses the accepted #339 harness at `18818e12`. Chromium received all seven staging headers on the document, scripts and local asset responses. [Prior staging-header evidence](https://github.com/Amirkianfar66/GameN/tree/766b613fab52a9a9655c6cfc548205461fc35610).

| State | 390 × 844 | 430 × 932 | 320 × 568 at 200% |
| --- | --- | --- | --- |
| Vote refusal and retained pick | [Capture](jail-vote-refused-390x844-100.png) | [Capture](jail-vote-refused-430x932-100.png) | [Capture](jail-vote-refused-320x568-200.png) |
| Voting closed | [Capture](jail-vote-closed-390x844-100.png) | [Capture](jail-vote-closed-430x932-100.png) | [Capture](jail-vote-closed-320x568-200.png) |
| Eligible voter waiting for an offer | [Capture](jail-vote-waiting-390x844-100.png) | [Capture](jail-vote-waiting-430x932-100.png) | [Capture](jail-vote-waiting-320x568-200.png) |
| Spectator with the same absent offer | [Capture](jail-vote-watch-390x844-100.png) | [Capture](jail-vote-watch-430x932-100.png) | [Capture](jail-vote-watch-320x568-200.png) |
| Appointment and retained pick | [Capture](appointment-refused-390x844-100.png) | [Capture](appointment-refused-430x932-100.png) | [Capture](appointment-refused-320x568-200.png) |
| Block and retained pick | [Capture](block-refused-390x844-100.png) | [Capture](block-refused-430x932-100.png) | [Capture](block-refused-320x568-200.png) |
| Role guide and library file | [Capture](card-guide-390x844-100.png) | [Capture](card-guide-430x932-100.png) | [Capture](card-guide-320x568-200.png) |
| Shared injections | [Capture](card-injections-390x844-100.png) | [Capture](card-injections-430x932-100.png) | [Capture](card-injections-320x568-200.png) |
| Engineer Knowledge | [Capture](card-engineer-capture-390x844-100.png) | [Capture](card-engineer-capture-430x932-100.png) | [Capture](card-engineer-capture-320x568-200.png) |
| Empty capture result | [Capture](engineer-capture-empty-390x844-100.png) | [Capture](engineer-capture-empty-430x932-100.png) | [Capture](engineer-capture-empty-320x568-200.png) |
| Scan blocked line | [Capture](card-scan-blocked-390x844-100.png) | [Capture](card-scan-blocked-430x932-100.png) | [Capture](card-scan-blocked-320x568-200.png) |
| Hospital room control | [Capture](hospital-room-control-390x844-100.png) | [Capture](hospital-room-control-430x932-100.png) | [Capture](hospital-room-control-320x568-200.png) |
| Hospital panel with Back to Panels | [Capture](hospital-panels-back-390x844-100.png) | [Capture](hospital-panels-back-430x932-100.png) | [Capture](hospital-panels-back-320x568-200.png) |
| Scan Cancel returns to person targeting | [Capture](scan-cancel-target-390x844-100.png) | [Capture](scan-cancel-target-430x932-100.png) | [Capture](scan-cancel-target-320x568-200.png) |
| Scanning while awaiting the result | [Capture](scan-pending-390x844-100.png) | [Capture](scan-pending-430x932-100.png) | [Capture](scan-pending-320x568-200.png) |
| Submitting during Blackout | [Capture](code-pending-390x844-100.png) | [Capture](code-pending-430x932-100.png) | [Capture](code-pending-320x568-200.png) |
| Scan result after scrolling | [Capture](scan-result-scroll-390x844-100.png) | [Capture](scan-result-scroll-430x932-100.png) | [Capture](scan-result-scroll-320x568-200.png) |
| Code result after scrolling | [Capture](code-result-scroll-390x844-100.png) | [Capture](code-result-scroll-430x932-100.png) | [Capture](code-result-scroll-320x568-200.png) |
| Roles scroll while Return is fixed | [Capture](end-roles-scroll-390x844-100.png) | [Capture](end-roles-scroll-430x932-100.png) | [Capture](end-roles-scroll-320x568-200.png) |

At 320 × 568 and 200% text, scrolling exposes the full Scan and Code result lines. The Roles list scrolls. A full row still clips above Return to lobby, with about 42 CSS pixels of clearance for an 87-pixel row.

The vote and office captures show the application refusal states with the current Designer components. Their inline notices await the canonical revisions in #340. [First review](https://github.com/Amirkianfar66/GameN/pull/340#issuecomment-7323174981) · [Eligible-voter requirement](https://github.com/Amirkianfar66/GameN/pull/340#issuecomment-7323618731).
