import { Night } from '@/constants/theme';

/**
 * nightPalette.ts
 * Dark mode for the Adhkar, Qaseedah and Wird screens. The greens come from the homepage.
 */

export const NIGHT_PALETTE = {
  bg: Night.bg,
  surface: Night.surface,
  surfaceAlt: Night.surfaceAlt,
  surfaceElevated: Night.surface,
  border: Night.borderStrong,
  text: Night.text,
  textSub: Night.textSub,
  textMuted: Night.textMuted,
  accent: Night.accent,
  primary: Night.accent,
  primarySoft: Night.accent,
  primaryGlow: 'rgba(154,211,187,0.16)',
  chip: Night.surfaceAlt,

  gold: Night.gold,
  goldSoft: 'rgba(230,198,127,0.16)',
  goldInk: Night.gold,
  goldHairline: 'rgba(230,198,127,0.32)',

  highlight: 'rgba(230,198,127,0.2)',
  highlightInk: '#f3dba0',
  chorusBg: 'rgba(230,198,127,0.12)',

  qaseedahChip: 'rgba(154,211,187,0.14)',
  qaseedahInk: Night.accent,
  naatChip: 'rgba(230,198,127,0.14)',
  naatInk: Night.gold,
} as const;
