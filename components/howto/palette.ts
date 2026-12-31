import { Colors, Night } from '@/constants/theme';

/**
 * Shared palette for the How-To / guide content system.
 *
 * Two parallel tokens: `light` and `night`. Consumers pass `nightMode: boolean` and pick the
 * matching set. Keeping both in one file means every guide component agrees on the exact
 * colors, spacing, and type scale so the whole guide system looks unified.
 */

export const GUIDE_NIGHT_PALETTE = {
  bg: Night.bg,
  surface: Night.surface,
  surfaceAlt: Night.surfaceAlt,
  border: Night.borderStrong,
  text: Night.text,
  textSub: Night.textSub,
  textMuted: Night.textMuted,
  accent: Night.accent,
  primary: Night.accent,
} as const;

export type GuideNightPalette = typeof GUIDE_NIGHT_PALETTE;

export const GUIDE_LIGHT_PALETTE = {
  bg: Colors.background,
  surface: Colors.surface,
  surfaceAlt: Colors.surfaceElevated,
  border: Colors.border,
  text: Colors.textPrimary,
  textSub: Colors.textSecondary,
  textMuted: Colors.textSubtle,
  accent: Colors.primary,
} as const;

export const pickPalette = (nightMode: boolean) =>
  (nightMode ? GUIDE_NIGHT_PALETTE : GUIDE_LIGHT_PALETTE) as typeof GUIDE_NIGHT_PALETTE;

/** Type scale specific to the guide system. Kept separate from global theme to avoid churn. */
export const GuideType = {
  arabicSize: 30,
  arabicLineHeight: 62,
  arabicInlineSize: 23,
  arabicInlineLineHeight: 46,
  transliterationSize: 16,
  transliterationLineHeight: 26,
  meaningSize: 16.5,
  meaningLineHeight: 26,
  bodySize: 16,
  bodyLineHeight: 25,
  labelSize: 13,
  labelLetterSpacing: 0,
} as const;
