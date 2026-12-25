# Scoring rules

Read only the excerpt for the format you are changing. They are small on purpose.

| Code | Rules |
|---|---|
| `timekeeper.scoring.ama.ts` (AMA time keeper) | [2027 AMA Racing Rulebook](https://americanmotorcyclist.com/wp-content/uploads/2026/12/2027-AMA-Racing-Rulebook-compressed.pdf) (§2.5 A-E; unchanged from 2026). Copyrighted: don't copy it into the repo |
| `timekeeper.scoring.brandx.ts` (NETRA Brand X) | `docs/rules/netra-2023-timekeeper.md` (Articles VI and VII) |
| ECEA club rules (reference; no scorer yet) | `docs/rules/ecea-2026-timekeeper.md` |
| `src/lib/SprintUtil.ts` (sprint) | the Sprint sections of the same three sources |

The full rulebooks (`docs/rules/full/`) are 100-700 KB each and are excluded from search by the repo's `.ignore`. Open one only for a rule the excerpt lacks, by path and a narrow line range or section, never whole. Shell `grep` ignores `.ignore`, so use `rg` or the Grep tool.

Cite the excerpt section (e.g. AMA 2027 §2.5 E.5) in code comments and tests.
