// Client-side check of health values before they're sent. The server checks them again.
// This file was written with help from Claude Code.

export const DEFAULT_MAX_HEALTH = 100;

export function isValidHealthChange(before: number, after: number, max = DEFAULT_MAX_HEALTH) {
    const inRange = (value: number) => Number.isInteger(value) && value >= 0 && value <= max;
    return inRange(before) && inRange(after) && after <= before;
}
