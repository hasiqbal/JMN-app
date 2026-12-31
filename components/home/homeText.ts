import { Platform, type TextStyle } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';

const { regular, bold, serif, serifBold } = HOMEPAGE.text;

/** The words over the sky are already large, so they grow the least. */
export const FIXED_AREA_MAX_SCALE = 1.15;
/** The timetable and donation area. homeLayout.ts makes the rows taller to match. */
export const TABLE_MAX_SCALE = 1.25;
export const PAGE_MAX_SCALE = 1.5;

/**
 * Android can measure these fonts slightly narrower than it draws them, which cuts off the
 * last letters. So never let a Text take its width from its own words: give it `flex: 1`,
 * a width, or a stretched parent, with room to spare.
 */
export const font = {
  regular: { fontFamily: regular } as TextStyle,
  bold: { fontFamily: bold } as TextStyle,
  serif: { fontFamily: serif } as TextStyle,
  serifBold: { fontFamily: serifBold } as TextStyle,
};

/** The phone's own font, as on the original timetable. */
const own = Platform.select({ ios: 'System', android: 'sans-serif', default: 'Roboto, system-ui, sans-serif' });
export const plain = {
  medium: { fontFamily: own, fontWeight: '500' } as TextStyle,
  bold: { fontFamily: own, fontWeight: '700' } as TextStyle,
};

/** Space around the letters, so the shadow is not cut off in a visible box. It takes up no room. */
export const SHADOW_ROOM = 10;
const room: TextStyle = {
  paddingHorizontal: SHADOW_ROOM, marginHorizontal: -SHADOW_ROOM, paddingVertical: SHADOW_ROOM, marginVertical: -SHADOW_ROOM,
};

/** Keeps white text readable over the sky. */
export const skyShadow: TextStyle = Platform.OS === 'web'
  ? ({ ...room, textShadow: '0 0 10px #00000080' } as unknown as TextStyle)
  : { ...room, textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 };

export const tabular: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };

/** Shortens long text at the end of a sentence, or between words, and marks it with "…". Never inside a word. */
export function shorten(text: string, limit: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  const part = clean.slice(0, limit + 1);
  const sentence = part.match(/^.*[.!?](?=\s)/)?.[0] ?? '';
  if (sentence.length >= limit * 0.5) return `${sentence} …`;
  return `${part.slice(0, part.lastIndexOf(' ')).replace(/[\s,;:.–-]+$/, '')}…`;
}
