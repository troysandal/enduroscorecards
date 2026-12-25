# Scoring rules

Read only the excerpt for the format you are changing. They are small on purpose.

| Code | Rules excerpt |
|---|---|
| `timekeeper.scoring.ama.ts` (AMA time keeper) | `docs/rules/ama-2027-timekeeper.md` (§2.5 A-E; unchanged from 2026) |
| `timekeeper.scoring.brandx.ts` (NETRA Brand X) | `docs/rules/netra-2023-timekeeper.md` (Articles VI and VII) |
| ECEA club rules (reference; no scorer yet) | `docs/rules/ecea-2026-timekeeper.md` |
| `src/lib/SprintUtil.ts` (sprint) | the Sprint sections of the same three files |

The full rulebooks (`docs/rules/full/`) are 100-700 KB each and are excluded from search by the repo's `.ignore`. Open one only for a rule the excerpt lacks, by path and a narrow line range or section, never whole. Shell `grep` ignores `.ignore`, so use `rg` or the Grep tool.

Cite the excerpt section (e.g. AMA 2027 §2.5 E.5) in code comments and tests.
