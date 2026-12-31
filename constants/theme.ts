import { HOMEPAGE } from '@/constants/homepageConfig';

/**
 * The app's design values. The homepage is the source: these names carry its colours,
 * lettering and shapes to every other screen. Change a colour in homepageConfig.ts, not here.
 */
const { board, colours, page, text } = HOMEPAGE;

export const Colors = {
  // Greens
  forest: colours.emerald, // headings, selected items, main buttons
  forestDeep: colours.giving,
  primary: board.current, // emerald: active states, links, switches
  primaryLight: '#4f8f78',
  primarySoft: '#e3ebe1',
  accent: board.current,

  // Surfaces
  background: page.light.background,
  headerBg: page.light.background,
  surface: page.light.sheet,
  surfaceAlt: '#f0ecdf',
  surfaceElevated: board.ivory,
  band: page.light.band,
  border: page.light.line,
  borderStrong: page.light.cardLine,
  navBackground: page.light.menu,

  // Text
  textPrimary: page.light.text,
  textSecondary: page.light.softText,
  textSubtle: '#6f776f',
  textInverse: '#ffffff',

  // Meaning
  success: board.current,
  warning: '#a8782a',
  error: '#a33a2c',
  errorSoft: '#f6e4de',

  // Prayer times
  prayerActive: board.current,
  prayerNext: board.next,
  prayerPassed: page.light.band,

  // Gold, for Fridays, ornaments and the main donate buttons
  goldButton: colours.gold,
  goldButtonText: colours.goldText,
  goldOnGreen: colours.goldLight,
  gold: colours.goldDeep,
  goldSoft: board.next,
  goldInk: page.light.pinned,
  goldHairline: '#a57c2847',

  // ==highlighted== words from the portal
  highlight: '#f6e7ad',
  highlightInk: '#5c4212',
  chorusBg: board.next,

  // Qaseedah and Naat labels
  qaseedahChip: '#e3ebe1',
  qaseedahInk: board.current,
  qaseedahInkDark: colours.emerald,
  naatChip: board.next,
  naatInk: page.light.pinned,
};

/** Dark mode, in the same greens as the homepage's dark mode. */
export const Night = {
  bg: page.dark.background,
  surface: page.dark.sheet,
  surfaceAlt: page.dark.card,
  border: page.dark.line,
  borderStrong: page.dark.cardLine,
  text: page.dark.text,
  textSub: page.dark.softText,
  textMuted: '#8a9c92',
  accent: page.dark.accent,
  gold: colours.gold,
};

export const Fonts = {
  regular: text.regular,
  medium: text.medium,
  semibold: text.bold,
  bold: text.strong,
  heading: text.serif,
  headingStrong: text.serifBold,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Radius = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 14,
  full: 999,
};

/** Line icons: size and stroke, as on the homepage. */
export const Icon = { size: 22, small: 18, stroke: 1.75 };

/** The least a button may measure in either direction. */
export const TOUCH = 48;

export const Typography = {
  displayLarge: { fontFamily: Fonts.heading, fontSize: 26, lineHeight: 34 },
  displayMedium: { fontFamily: Fonts.heading, fontSize: 22, lineHeight: 30 },
  titleLarge: { fontFamily: Fonts.heading, fontSize: 20, lineHeight: 28 },
  titleMedium: { fontFamily: Fonts.semibold, fontSize: 17, lineHeight: 24 },
  titleSmall: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22 },
  bodyLarge: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 25 },
  bodyMedium: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 22 },
  bodySmall: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 20 },
  labelLarge: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 20 },
  labelMedium: { fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 18 },
  arabic: { fontSize: 22, fontWeight: '400' as const, lineHeight: 38 },
};
