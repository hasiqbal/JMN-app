import { Platform, type TextStyle } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';

const { regular, semi, bold } = HOMEPAGE.text;

/** Large-text settings still work, but stop before the timetable columns collide. */
export const FIXED_AREA_MAX_SCALE = 1.15;
export const PAGE_MAX_SCALE = 1.5;

export const font = {
  regular: { fontFamily: regular } as TextStyle,
  semi: { fontFamily: semi } as TextStyle,
  bold: { fontFamily: bold } as TextStyle,
};

/** Keeps white text readable over the sky. */
export const skyShadow: TextStyle = Platform.OS === 'web'
  ? ({ textShadow: '0 1px 2px #0005, 0 1px 14px #0005' } as unknown as TextStyle)
  : { textShadowColor: 'rgba(0,0,0,0.42)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 };

export const tabular: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };
