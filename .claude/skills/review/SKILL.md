---
name: review
description: Phase 4 of /run-cycle - reviewer and security-reviewer review the diff in parallel; the lead verifies blocking findings and records review.md in the worktree.
---
# /review <ID>

1. `node harness/scripts/cycle.mjs focus <ID>`.
2. Delegate **in parallel** to `reviewer` and `security-reviewer`: cycle ID, worktree path, "review the diff against origin/main plus uncommitted changes".
3. **Verify every blocking finding yourself** before acting on it: open the location, confirm the scenario. Downgrade or drop findings you cannot confirm (say why). Privacy, secret and content findings stay blocking.
4. Write `docs/cycles/<ID>/review.md` in the worktree: each finding (id, severity, category, location, scenario, your verification, outcome: fixed / waived by user / open / dropped). Keep the summary block exact:
   ```
   Blocking found: n
   Blocking fixed: n
   Blocking waived: n
   Blocking open: n
   Non-blocking: n
   ```
5. Open blocking findings → fix round via `/implement <ID>`, then `/verify` and `/review` again. Only the **user** can waive a blocking finding; record the reason.
6. `Blocking open: 0` → `node harness/scripts/cycle.mjs move <ID> reviewed`. Worthwhile non-blocking findings become new backlog items (ask the analyst, in a docs worktree) instead of growing this PR.
