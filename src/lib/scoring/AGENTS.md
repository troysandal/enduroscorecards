# Scoring rules

**Time keeper scoring matches Moto-Tally, the official scoring site.** `docs/rules/mototally-scoring.md` is the spec for both formats (AMA is its "Timekeeping", NETRA Brand X its "BrandX"). Where a rule book says something else, Moto-Tally wins: don't "fix" the code to match the book. Left out on purpose: Not Counted checks and the lost scorecard penalty. Also on purpose: a dropped check with no time has no effect, like Not Counted, where a Moto-Tally Thrown Out check would end the card.

Read only the excerpt for the format you are changing. They are small on purpose.

| Code | Rules |
|---|---|
| `timekeeper.scoring.ama.ts` (AMA time keeper) | Spec: `docs/rules/mototally-scoring.md`. Background: [2027 AMA Racing Rulebook](https://americanmotorcyclist.com/wp-content/uploads/2026/12/2027-AMA-Racing-Rulebook-compressed.pdf) (§2.5 A-E; unchanged from 2026). Copyrighted: don't copy it into the repo |
| `timekeeper.scoring.brandx.ts` (NETRA Brand X) | Spec: `docs/rules/mototally-scoring.md`. Background: `docs/rules/netra-2023-timekeeper.md` (Articles VI and VII) |
| ECEA club rules (reference; no scorer yet) | `docs/rules/ecea-2026-timekeeper.md` |
| `src/lib/SprintUtil.ts` (sprint) | the Sprint sections of the AMA, NETRA and ECEA rules above |

The full rulebooks (`docs/rules/full/`) are 100-700 KB each and are excluded from search by the repo's `.ignore`. Open one only for a rule the excerpt lacks, by path and a narrow line range or section, never whole. Shell `grep` ignores `.ignore`, so use `rg` or the Grep tool.

In code comments and tests, cite the rule book section (e.g. AMA 2027 §2.5 E.5), and say so where Moto-Tally differs from it.
