import { Platform, type TextStyle } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';

const { regular, bold, serif, serifBold } = HOMEPAGE.text;

/** Large-text settings still work, but stop before the timetable columns collide. */
export const FIXED_AREA_MAX_SCALE = 1.15;
export const PAGE_MAX_SCALE = 1.5;

export const font = {
  regular: { fontFamily: regular } as TextStyle,
  bold: { fontFamily: bold } as TextStyle,
  serif: { fontFamily: serif } as TextStyle,
  serifBold: { fontFamily: serifBold } as TextStyle,
};

/** Space around the letters, so the shadow is not cut off in a visible box. It takes up no room. */
export const SHADOW_ROOM = 10;
const room: TextStyle = {
  paddingHorizontal: SHADOW_ROOM, marginHorizontal: -SHADOW_ROOM, paddingVertical: SHADOW_ROOM, marginVertical: -SHADOW_ROOM,
};

/** Keeps white text readable over the sky. */
export const skyShadow: TextStyle = Platform.OS === 'web'
  ? ({ ...room, textShadow: '0 0 10px #0000004d' } as unknown as TextStyle)
  : { ...room, textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 };

export const tabular: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };
