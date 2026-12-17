# Add streak-count sorting to the Skills page

## Scope

Extend the Skills page sort control with a third option, streak count. Add `'streak'` to the `SkillSort` union in `SkillSheet.logic.ts` and extend `SkillSheetLogic.filterAndSort` to sort by `streakCount` descending, with skill name (`localeCompare`) as the tiebreaker — mirroring the existing level-sort convention. `SkillResponse.streakCount` is optional in the shared contracts, so treat a missing value as `0`. Add the new option to the sort `<select>` in `SkillSheet.tsx`. The sort selection remains in-session component state; no persistence.

## Files

- `frontend/src/components/SkillSheet/SkillSheet.logic.ts` (extend `SkillSort` and `filterAndSort`)
- `frontend/src/components/SkillSheet/SkillSheet.logic.test.ts` (new cases)
- `frontend/src/components/SkillSheet/SkillSheet.tsx` (new `<option>` in the sort control)

## Done when

- The Skills page sort control offers Name, Level, and Streak options.
- Selecting Streak orders skills by highest streak count first; equal streak counts are ordered alphabetically by name.
- Skills with no `streakCount` (undefined) sort as if their streak is `0`.
- Filtering still applies before sorting, and name sorting behavior is unchanged.
- Full test suite and lint pass (`pnpm test`, lint, prettier check).

## Tests to write

- `SkillSheet.logic.test.ts`: descending order by streak count; name tiebreak on equal streaks; `undefined` streakCount treated as `0`; streak sort combined with a filter; existing name/level cases still pass unchanged.

## Out of scope

- Persisting the sort choice across reloads (explicitly rejected).
- Sorting by best streak (`bestStreak`) or any other skill attribute.
- Sticky header layout work (see `sticky-app-header.md`).
- Backend/API changes — `streakCount` already exists on the response contract.
