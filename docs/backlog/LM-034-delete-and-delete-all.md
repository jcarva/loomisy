# LM-034 — Delete a drawing and delete all data

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-033
- **Specs:** capture.md R-CP-35, R-CP-50, R-CP-51; privacy.md R-PV-13…R-PV-17; gamification.md R-GM-15, §11; product.md R-PR-14, R-PR-65 (service part); AC-CP-34, AC-CP-35, AC-PV-5, AC-PV-6, AC-PV-7, AC-PV-8, AC-PV-10

## Goal

The two deletion services: one drawing (record, folder, pending page; award kept) and all data (one exclusive transaction, database clean-up, files, session reset).

## Scope

**In:**
- Delete one drawing in the write queue (R-CP-35, R-CP-50); a running check ends as a no-op (R-CP-41).
- Delete all data: records, gamification reset and settings in one exclusive transaction; `secure_delete` or checkpoint plus `VACUUM` as the storage ADR says; files deleted after commit; session state reset (R-PV-15, R-PV-16); the library-file allow-list (R-PV-17); failure leaves everything intact.

**Out:** the D-2 dialog (LM-049) and the S-22 screen (LM-056).

## Acceptance

- AC-CP-34, AC-CP-35, AC-PV-5 (file-name comparison with a fresh install), AC-PV-6, AC-PV-7 (service part: failure reported, nothing deleted), AC-PV-8, AC-PV-10.

## Notes

- Whether the ML Kit metrics queue may be cleared comes from LM-010; until then it is allow-listed (R-PV-17).
