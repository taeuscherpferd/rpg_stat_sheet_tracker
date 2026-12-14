# Show the fire icon and count only for positive values

## Scope

On skill tiles and in the skill details modal, show the fire icon and its attached count together only when the fire value is greater than zero.

## Files

- Skill tile component
- Skill details modal component

## Done when

- Both views hide the icon and count when the value is zero or negative.
- Both views show the icon and count when the value is positive.

## Tests to write

- In both views, verify that the icon and count are hidden at `-1` and `0` and visible at `1`.

## Out of scope

- Changes to how the fire value is calculated or how the icon and count are styled.
