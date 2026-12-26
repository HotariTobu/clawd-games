import { characters } from "./characters";
// Only characters able to hide on their own, without hands or restraints.
export const hideCharacters = characters
  .filter((character) => character.hide)
  .map((character) => character.image);

// Draw every variation before repeating one, including across bag boundaries.
export function variationBag<T>(values: readonly T[], random = Math.random) {
  if (!values.length)
    throw new Error("A variation bag needs at least one item");
  let remaining: T[] = [],
    previous: T | undefined;
  return () => {
    if (!remaining.length) {
      remaining = [...values];
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
      }
      if (
        remaining.length > 1 &&
        remaining[remaining.length - 1] === previous
      ) {
        [remaining[0], remaining[remaining.length - 1]] = [
          remaining[remaining.length - 1],
          remaining[0],
        ];
      }
    }
    previous = remaining.pop()!;
    return previous;
  };
}
