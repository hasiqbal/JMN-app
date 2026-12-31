import React from 'react';
import {
  Text as NativeText, TextInput as NativeInput, StyleSheet,
  type TextInputProps, type TextProps, type TextStyle,
} from 'react-native';
import { Fonts } from '@/constants/theme';

/**
 * The app's lettering. Use this Text instead of React Native's.
 *
 * - Without a font of its own, text is set in Inter at the weight asked for.
 * - A text that names its own font (Quran, Arabic, Urdu, headings) is left exactly as it is,
 *   and so is Arabic script without one: the phone's own font draws it, marks and all.
 * - ﷺ is drawn from the Indo-Pak font, slightly larger, because phones draw it as a small blot.
 */
const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdf9\ufdfb-\ufdff\ufe70-\ufefc]/;
const SALAWAT = '\ufdfa';
/** What the text around a nested one is set in: our lettering, a font of its own, or nothing yet. */
type Setting = 'inter' | 'own' | null;
const Around = React.createContext<Setting>(null);

function interFor(weight: TextStyle['fontWeight']): string {
  const value = weight === 'bold' ? 700 : Number(weight) || 400;
  if (value >= 700) return Fonts.bold;
  if (value >= 600) return Fonts.semibold;
  return value >= 500 ? Fonts.medium : Fonts.regular;
}

const hasArabic = (children: React.ReactNode) => (
  React.Children.toArray(children).some((child) => typeof child === 'string' && ARABIC.test(child))
);

function withSalawat(children: React.ReactNode, size: number): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child !== 'string' || !child.includes(SALAWAT)) return child;
    return child.split(SALAWAT).flatMap((part, index) => (index === 0 ? [part] : [
      <NativeText key={index} accessibilityLabel="peace and blessings be upon him" style={{ fontFamily: 'IndopakNastaleeq', fontSize: size * 1.3 }}>{SALAWAT}</NativeText>,
      part,
    ]));
  });
}

export const Text = React.forwardRef<NativeText, TextProps>(function Text({ style, children, ...rest }, ref) {
  const around = React.useContext(Around);
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const own = !!flat.fontFamily && !(Object.values(Fonts) as string[]).includes(flat.fontFamily);

  // Inside a verse or an Urdu passage, everything keeps that passage's font.
  if (own || (!flat.fontFamily && (around === 'own' || hasArabic(children)))) {
    return (
      <Around.Provider value="own">
        <NativeText ref={ref} style={style} {...rest}>{children}</NativeText>
      </Around.Provider>
    );
  }

  const { fontWeight, ...look } = flat;
  // A nested text with no weight of its own simply follows the text around it.
  const family = flat.fontFamily ?? (around && !fontWeight ? undefined : interFor(fontWeight));
  return (
    <Around.Provider value="inter">
      <NativeText ref={ref} style={[look, family ? { fontFamily: family } : null]} {...rest}>
        {withSalawat(children, flat.fontSize ?? 16)}
      </NativeText>
    </Around.Provider>
  );
});

export const TextInput = React.forwardRef<NativeInput, TextInputProps>(function TextInput({ style, ...rest }, ref) {
  const { fontWeight, ...look } = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  return <NativeInput ref={ref} style={[{ fontFamily: interFor(fontWeight) }, look]} {...rest} />;
});
