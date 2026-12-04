# Food controls on the live-sync phone candidate

The integrated phone source is `27b59dad6148234076ed75a427ddc628e5b3b243`. These images use the repository’s synthetic Winch and Panel fixtures, the 390 × 844 iPhone viewport, standard text and the seven staging response headers. Every image uses the existing `design-0.10.0` Food presentation. The app code is mounted with its real controls and handles native touch. No live match was photographed.

## Winch Hold

| Ready for contact | Finger down with the original command still pending |
| --- | --- |
| ![Hold before contact](hold-ready.png) | ![Depressed Hold before acknowledgment](hold-pressed.png) |

The button moves down on touch. The crate stays at the intake in both images because the partner-visible lift requires a server update. [Designer’s Winch sheet](../../../../design/phone-ui/components/food/review/390x844-case-food-winch-02.jpg)

## Panel controls

| Designer’s Release | Integrated Release | Designer’s Lock | Integrated Lock |
| --- | --- | --- | --- |
| ![Designer Release](../../../../design/phone-ui/components/food/review/390x844-food-panel-03.jpg) | ![Integrated Release](release.png) | ![Designer Lock](../../../../design/phone-ui/components/food/review/390x844-food-panel-04.jpg) | ![Integrated Lock](lock.png) |

The static comparison uses an authorized fresh read. A separate connected run also exercised Lock with the earlier Release response deliberately delayed. The original Release and the newer Lock both received their own receipts. The Designer’s newer Food component has separate adoption tracking. This PR changes control timing on the Food presentation already used in staging.

The screenshots are review evidence. Record the visual decision on [PR #368](https://github.com/Amirkianfar66/GameN/pull/368).
