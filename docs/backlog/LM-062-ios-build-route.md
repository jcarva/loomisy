# LM-062 — iOS build route: VisionKit scanning and landmarks on iOS

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-006, LM-035, LM-037
- **Specs:** [02-product.md](../02-product.md) P-08; [01-context.md](../01-context.md) C-11, C-12; capture.md R-CP-58 (iOS camera text), §18 item 1 (iOS route); privacy.md R-PV-35 (iOS build without ML Kit)

## Goal

Implement the iOS routes chosen in LM-010 and LM-012 (likely Apple VisionKit's document camera for scanning), so the iOS build is a real build of the app, not only stubs.

## Scope

**In:** the iOS `DocumentScannerAdapter` and landmark route per the ADRs; `NSCameraUsageDescription` and any texts the scanner ADR names; confirm the iOS build contains no ML Kit or other transmitting SDK (needed for R-PV-35's label).

**Out:** releasing on iOS (out of v1); iOS backup and privacy-label work (LM-069).

## Acceptance

- The iOS cloud build (LM-006) is green with the real routes.
- A static check on the iOS dependency list: no ML Kit and nothing on the AC-PV-2 denylist.

## Notes

- C-12: no local iOS builds; checked only in the cloud. Running on an iPhone is not possible from the development machine; any device check needs the user.
- Can move after v1 if the user prefers: LM-035 and LM-037 already keep the iOS build green.
