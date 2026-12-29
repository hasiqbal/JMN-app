import { Platform, type TextStyle } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';

const { regular, bold } = HOMEPAGE.text;

/** Large-text settings still work, but stop before the timetable columns collide. */
export const FIXED_AREA_MAX_SCALE = 1.15;
export const PAGE_MAX_SCALE = 1.5;

export const font = {
  regular: { fontFamily: regular } as TextStyle,
  bold: { fontFamily: bold } as TextStyle,
};

/** Keeps white text readable over the sky. */
export const skyShadow: TextStyle = Platform.OS === 'web'
  ? ({ textShadow: '0 0 10px #0000004d' } as unknown as TextStyle)
  : { textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 };

export const tabular: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };
