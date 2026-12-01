---
paths:
  - "app.json"
  - "app.config.*"
  - "eas.json"
  - "plugins/**"
  - ".worktrees/*/app.json"
  - ".worktrees/*/app.config.*"
  - ".worktrees/*/eas.json"
  - ".worktrees/*/plugins/**"
---
# Rules for native configuration

- `ios/` and `android/` are generated (Continuous Native Generation) and git-ignored: never edit them; native changes go through Expo config plugins.
- A change here (new permission, plugin, entitlement, build profile) needs the architect's plan to say why, and the security-reviewer checks it.
- Every permission has a user-facing reason string, and is requested only where the feature needs it.
- Build profiles: `development` and `preview` for agents and CI; `production` only by the user (B10: no production builds, submissions or OTA updates by agents).
- New native packages must support the New Architecture and the current Expo SDK; record the check in the plan.
