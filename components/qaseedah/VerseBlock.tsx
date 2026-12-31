import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';

import { Colors, Fonts, Radius } from '@/constants/theme';
import { ArabicTextBlock } from './ArabicTextBlock';
import { TransliterationBlock } from './TransliterationBlock';
import { TranslationBlock } from './TranslationBlock';
import { UrduBlock } from './UrduBlock';
import type {
  LanguageFontScales,
  LayerVisibility,
  NightPaletteType,
  PrimaryLanguage,
  VerseRole,
} from './types';

type VerseLanguageKey = 'arabic' | 'transliteration' | 'english' | 'urdu';

type Props = {
  role: VerseRole;
  verseNumber?: number;
  chapterLabel?: string;
  isPoem?: boolean;
  primaryLanguage?: PrimaryLanguage;
  arabic: string;
  transliteration?: string;
  translation?: string;
  urdu?: string;
  isAutoTranslated?: boolean;
  layers: LayerVisibility;
  scale: number;
  languageScales?: LanguageFontScales;
  night: NightPaletteType | null;
};

function verseLabelFor(role: VerseRole, verseNumber?: number): string {
  if (role === 'opening-chorus') return 'Opening chorus';
  if (role === 'closing-chorus') return 'Closing chorus';
  if (verseNumber) return `Verse ${verseNumber}`;
  return 'Verse';
}

function primaryToLanguageKey(primaryLanguage?: PrimaryLanguage): VerseLanguageKey | null {
  if (primaryLanguage === 'arabic') return 'arabic';
  if (primaryLanguage === 'transliteration') return 'transliteration';
  if (primaryLanguage === 'english') return 'english';
  if (primaryLanguage === 'urdu') return 'urdu';
  return null;
}

export function VerseBlock({
  role,
  verseNumber,
  chapterLabel,
  isPoem,
  primaryLanguage,
  arabic,
  transliteration,
  translation,
  urdu,
  isAutoTranslated,
  layers,
  scale,
  languageScales,
  night,
}: Props) {
  const isChorus = role !== 'verse';
  const showChapterLabel = Boolean(chapterLabel && !isPoem);
  const primaryKey = primaryToLanguageKey(primaryLanguage);
  const defaultOrder: VerseLanguageKey[] = ['arabic', 'transliteration', 'english', 'urdu'];
  const languageOrder = primaryKey
    ? [primaryKey, ...defaultOrder.filter((key) => key !== primaryKey)]
    : defaultOrder;
  const nothingVisible =
    !layers.arabic && !layers.transliteration && !layers.english && !layers.urdu;
  const perLanguageScale: LanguageFontScales = {
    arabic: languageScales?.arabic ?? 1,
    transliteration: languageScales?.transliteration ?? 1,
    english: languageScales?.english ?? 1,
    urdu: languageScales?.urdu ?? 1,
  };

  const languageBlocks: Record<VerseLanguageKey, React.ReactNode> = {
    arabic: layers.arabic && arabic ? (
      <View key="arabic" style={styles.section}>
        <ArabicTextBlock text={arabic} scale={scale * perLanguageScale.arabic} night={night} />
      </View>
    ) : null,
    transliteration: layers.transliteration && transliteration ? (
      <View key="transliteration" style={styles.section}>
        <TransliterationBlock
          text={transliteration}
          scale={scale * perLanguageScale.transliteration}
          night={night}
        />
      </View>
    ) : null,
    english: layers.english && translation ? (
      <View key="english" style={styles.section}>
        <TranslationBlock text={translation} scale={scale * perLanguageScale.english} night={night} />
      </View>
    ) : null,
    urdu: layers.urdu && urdu ? (
      <View key="urdu" style={styles.section}>
        <UrduBlock text={urdu} scale={scale * perLanguageScale.urdu} night={night} />
      </View>
    ) : null,
  };

  return (
    <View
      style={[
        styles.wrap,
        night && styles.wrapNight,
        isChorus && styles.chorusWrap,
        isChorus && night && { backgroundColor: night.chorusBg ?? `${night.accent}14`, borderColor: night.goldHairline ?? night.border },
      ]}
    >
      {showChapterLabel ? (
        <Text
          style={[
            styles.chapterLabel,
            night && { color: night.textSub },
          ]}
          numberOfLines={2}
        >
          {chapterLabel}
        </Text>
      ) : null}
      {isChorus ? (
        <Text style={[styles.chorusOrnament, night && { color: night.gold ?? night.accent }]}>۞</Text>
      ) : null}
      {isChorus ? (
        <Text
          style={[
            styles.label,
            styles.chorusLabel,
            night && { color: night.textSub },
            night && { color: night.gold ?? night.accent },
          ]}
        >
          {verseLabelFor(role, verseNumber)}
        </Text>
      ) : verseNumber ? (
        <Text
          style={[
            styles.verseNumeral,
            night && { color: night.goldInk ?? night.accent },
          ]}
        >
          {verseNumber}
        </Text>
      ) : null}

      {languageOrder.map((key) => languageBlocks[key])}

      {isAutoTranslated ? (
        <Text style={[styles.hint, night && { color: night.textSub }]}>auto-assisted translation</Text>
      ) : null}

      {nothingVisible ? (
        <Text style={[styles.hint, night && { color: night.textSub }]}>
          Choose a language above to show the words.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignSelf: 'stretch',
    paddingHorizontal: 12,
    paddingVertical: 14,
    marginHorizontal: 2,
    alignItems: 'center',
    gap: 11,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(165,124,40,0.28)',
    backgroundColor: Colors.surface,
  },
  wrapNight: {
    borderColor: 'rgba(224,185,94,0.24)',
    backgroundColor: 'rgba(26,43,37,0.72)',
  },
  chorusWrap: {
    borderRadius: Radius.md,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.goldHairline,
    backgroundColor: Colors.chorusBg,
  },
  chorusOrnament: {
    fontSize: 15,
    color: Colors.gold,
    opacity: 0.75,
    marginBottom: -6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSubtle,
  },
  verseNumeral: {
    fontFamily: Fonts.heading,
    fontSize: 18,
    lineHeight: 25,
    color: Colors.goldInk,
    fontWeight: '400',
  },
  chapterLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    color: Colors.textSubtle,
    textAlign: 'center',
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    paddingHorizontal: 4,
    marginBottom: -1,
  },
  chorusLabel: {
    fontSize: 15,
    lineHeight: 21,
    color: Colors.goldInk,
  },
  section: {
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    alignItems: 'center',
    overflow: 'hidden',
    paddingVertical: 1,
  },
  hint: {
    fontSize: 13,
    color: Colors.textSubtle,
    fontStyle: 'italic',
    marginTop: 4,
    textAlign: 'center',
  },
});
