import { POSITION_STEP } from "@/lib/applications/constants";

/**
 * Fractional indexing for board order.
 *
 * A card dropped between two others takes the midpoint of their positions, so
 * persisting a reorder writes exactly one row instead of renumbering the
 * column. Positions start `POSITION_STEP` apart to leave room for that.
 */
export function positionBetween(
  before: number | undefined,
  after: number | undefined,
): number {
  if (before === undefined && after === undefined) {
    return POSITION_STEP;
  }

  if (before === undefined) {
    // Dropped at the top: halve the first card's position.
    return (after as number) / 2;
  }

  if (after === undefined) {
    return before + POSITION_STEP;
  }

  return (before + after) / 2;
}

/**
 * Repeated midpoints eventually exhaust float precision. Below this gap the
 * column is renumbered rather than subdivided again.
 */
export const MIN_POSITION_GAP = 1;

export function needsRenormalisation(sortedPositions: number[]): boolean {
  for (let index = 1; index < sortedPositions.length; index += 1) {
    if (sortedPositions[index] - sortedPositions[index - 1] < MIN_POSITION_GAP) {
      return true;
    }
  }

  return false;
}
