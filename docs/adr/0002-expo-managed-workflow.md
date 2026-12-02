# ADR-0002: Expo managed workflow

- **Status:** Accepted (user, 2026-11-30). Library choices below are **proposed**; they are confirmed in the LM-001 plan after checking current versions.
- **Superseded in part:** the Storage row, by [ADR-0006](0006-on-device-storage.md) (2026-12-02).

## Context

Loomisy is a React Native app built on a Linux (WSL2) machine. It needs the camera, the photo library, on-device image processing and face landmarks ([ADR-0003](0003-on-device-processing.md)). Android ships first; iOS must keep building.

## Options considered

1. **Expo, managed with Continuous Native Generation (CNG).** Native folders are generated from config; native changes go through config plugins; cloud builds (EAS) cover iOS without a Mac. *Chosen.*
2. **Bare React Native.** Full native control, but native folders to maintain by hand and no iOS builds from Linux without extra services.

## Decision

- Expo, managed, with CNG. `ios/` and `android/` are generated and git-ignored; native changes only through config plugins (an architect-gated change).
- **Development builds**, not Expo Go: the on-device vision libraries are native modules.
- TypeScript strict; the New Architecture; Hermes.
- **Proposed stack** (checked and confirmed in LM-001, never from memory):

  | Concern | Proposal |
  |---|---|
  | Navigation | Expo Router |
  | Local state | Zustand |
  | Validation | zod |
  | Storage | ~~MMKV for progress; `expo-secure-store` for anything sensitive; files in the app's private storage~~ *Superseded by [ADR-0006](0006-on-device-storage.md): `expo-sqlite` for records, attempts, gamification state and settings; files in the app's private storage via `expo-file-system`.* |
  | Lists, motion | FlashList; Reanimated and Gesture Handler |
  | Drawing on screen | React Native Skia |
  | Text | i18next with `expo-localization` |
  | Unit and component tests | Jest with React Native Testing Library |
  | End-to-end tests | Maestro |
  | Components catalogue | Storybook for React Native |
  | Lint and format | ESLint (flat config) and Prettier |

- **Dependencies are installed with `npx expo install`** so their versions match the SDK. New native packages must support the New Architecture; the security reviewer checks this and the licence.
- **Verification:** `npm run verify` runs locally (types, lint, unit and component tests, `expo-doctor`, a bundle export). CI adds an Android build with Maestro on an emulator, and an iOS cloud build.

## Consequences

- iOS problems surface in CI only, never locally.
- EAS build quota on the free plan is limited; CI builds iOS only where it matters (for example on `main` and on PRs that touch native config).
- Outward-facing EAS commands (`eas submit`, `eas update`, production builds) are gated like GitHub writes ([ADR-0005](0005-harness-port-from-ai-builder.md)).
