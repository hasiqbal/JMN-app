import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';

import { Segments } from '@/components/ui/Choice';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { Colors, Fonts, Night, Radius, Spacing, Typography } from '@/constants/theme';

export type SacredContentModuleProps = {
  hadithLabel: string;
  hadithLabelUrdu?: string;
  hadithPreview: string;
  hadithPreviewUrdu?: string;
  hadithSource: string;
  hadithSourceUrdu?: string;
  onPressHadith: () => void;
  verseLabel: string;
  verseLabelUrdu?: string;
  versePreview: string;
  versePreviewUrdu?: string;
  verseReference: string;
  onPressVerse: () => void;
  hadithExpandHint?: string;
  hadithExpandHintUrdu?: string;
  verseExpandHint?: string;
  verseExpandHintUrdu?: string;
  autoFlipMs?: number;
  isLoading?: boolean;
  nightMode?: boolean;
};

export type SacredReadingSheetProps = {
  visible: boolean;
  title: string;
  titleUrdu?: string;
  narratorText?: string;
  fullText: string;
  reference: string;
  referenceUrdu?: string;
  secondaryText?: string;
  showUrduToggle?: boolean;
  onRequestUrduText?: () => Promise<string>;
  footerActionLabel?: string;
  onFooterAction?: () => void;
  secondaryFooterActionLabel?: string;
  onSecondaryFooterAction?: (languageMode: 'english' | 'urdu') => void;
  onClose: () => void;
  nightMode?: boolean;
};

const DAY = {
  cardBg: '#ffffff',
  cardBorder: 'rgba(31,104,82,0.22)',
  cardShadow: 'rgba(60,81,72,0.10)',
  hadithTint: 'rgba(31,104,82,0.10)',
  verseTint: 'rgba(31,104,82,0.10)',
  heading: '#1f6852',
  text: '#1a2b25',
  reference: '#58645c',
  arabicSecondary: '#1f6852',
  cta: '#1f6852',
  segmentedText: '#58645c',
  segmentedTextActive: '#1a2b25',
  segmentedBorder: 'rgba(31,104,82,0.24)',
  segmentedBg: 'rgba(255,255,255,0.48)',
  segmentedActiveBg: 'rgba(255,255,255,0.9)',
  skeleton: '#e3ebe1',
  sheetBg: '#ffffff',
  sheetBorder: 'rgba(31,104,82,0.22)',
  sheetText: '#1a2b25',
  sheetSubText: '#58645c',
  sheetArabic: '#1f6852',
  sheetHandle: 'rgba(31,104,82,0.35)',
  overlay: 'rgba(0,0,0,0.36)',
  tileBadgeBg: 'rgba(31,104,82,0.10)',
  tileBadgeText: '#1f6852',
};

const NIGHT = {
  cardBg: '#1a2b25',
  cardBorder: 'rgba(169,185,176,0.14)',
  cardShadow: 'rgba(0,0,0,0.25)',
  hadithTint: 'rgba(79,143,120,0.14)',
  verseTint: 'rgba(154,211,187,0.16)',
  heading: '#9ad3bb',
  text: '#e3ebe1',
  reference: '#d5c7a2',
  arabicSecondary: '#e3ebe1',
  cta: '#a9b9b0',
  segmentedText: '#d5c7a2',
  segmentedTextActive: '#f5f3ec',
  segmentedBorder: 'rgba(169,185,176,0.28)',
  segmentedBg: 'rgba(0,0,0,0.12)',
  segmentedActiveBg: 'rgba(255,255,255,0.12)',
  skeleton: '#17413a',
  sheetBg: '#1a2b25',
  sheetBorder: 'rgba(227,235,225,0.16)',
  sheetText: '#f5f3ec',
  sheetSubText: '#a9b9b0',
  sheetArabic: '#e3ebe1',
  sheetHandle: 'rgba(227,235,225,0.4)',
  overlay: 'rgba(0,0,0,0.42)',
  tileBadgeBg: 'rgba(227,235,225,0.10)',
  tileBadgeText: '#e3ebe1',
};

function getPalette(nightMode?: boolean) {
  return nightMode ? NIGHT : DAY;
}

function hasUrduGlyphs(value: string) {
  return /[\u0600-\u06FF]/.test(value);
}

function LoadingSkeleton({ nightMode }: { nightMode?: boolean }) {
  const palette = getPalette(nightMode);

  return (
    <View style={[styles.shell, styles.skeletonShell, { backgroundColor: palette.cardBg, borderColor: palette.cardBorder }]}>
      <View style={styles.skeletonPanel}>
        <View style={[styles.skeletonLine, styles.skeletonHeading, { backgroundColor: palette.skeleton }]} />
        <View style={[styles.skeletonLine, styles.skeletonBodyWide, { backgroundColor: palette.skeleton }]} />
        <View style={[styles.skeletonLine, styles.skeletonBodyShort, { backgroundColor: palette.skeleton }]} />
        <View style={[styles.skeletonLine, styles.skeletonHint, { backgroundColor: palette.skeleton }]} />
      </View>

      <View style={styles.skeletonPanel}>
        <View style={[styles.skeletonLine, styles.skeletonHeading, { backgroundColor: palette.skeleton }]} />
        <View style={[styles.skeletonLine, styles.skeletonBodyWide, { backgroundColor: palette.skeleton }]} />
        <View style={[styles.skeletonLine, styles.skeletonBodyShort, { backgroundColor: palette.skeleton }]} />
        <View style={[styles.skeletonLine, styles.skeletonHint, { backgroundColor: palette.skeleton }]} />
      </View>
    </View>
  );
}

export function SacredContentModule({
  hadithLabel,
  hadithLabelUrdu,
  hadithPreview,
  hadithPreviewUrdu,
  hadithSource,
  hadithSourceUrdu,
  onPressHadith,
  verseLabel,
  verseLabelUrdu,
  versePreview,
  versePreviewUrdu,
  verseReference,
  onPressVerse,
  hadithExpandHint = 'Read more',
  hadithExpandHintUrdu,
  verseExpandHint = 'Read more',
  verseExpandHintUrdu,
  autoFlipMs = 3200,
  isLoading,
  nightMode,
}: SacredContentModuleProps) {
  const palette = getPalette(nightMode);

  const hadithLabelSafe = hadithLabel.trim();
  const hadithLabelUrduSafe = (hadithLabelUrdu ?? '').trim();
  const hadithPreviewSafe = hadithPreview.trim();
  const hadithPreviewUrduSafe = (hadithPreviewUrdu ?? '').trim();
  const hadithSourceSafe = hadithSource.trim();
  const hadithSourceUrduSafe = (hadithSourceUrdu ?? '').trim();
  const hadithExpandHintSafe = hadithExpandHint.trim();
  const hadithExpandHintUrduSafe = (hadithExpandHintUrdu ?? '').trim();

  const verseLabelSafe = verseLabel.trim();
  const verseLabelUrduSafe = (verseLabelUrdu ?? '').trim();
  const versePreviewSafe = versePreview.trim();
  const versePreviewUrduSafe = (versePreviewUrdu ?? '').trim();
  const verseReferenceSafe = verseReference.trim();
  const verseExpandHintSafe = verseExpandHint.trim();
  const verseExpandHintUrduSafe = (verseExpandHintUrdu ?? '').trim();

  const shouldAutoFlipLanguage = !!(
    (hadithLabelSafe && hadithLabelUrduSafe)
    || (verseLabelSafe && verseLabelUrduSafe)
    || (hadithExpandHintSafe && hadithExpandHintUrduSafe)
    || (verseExpandHintSafe && verseExpandHintUrduSafe)
  );

  const [showUrduCopy, setShowUrduCopy] = React.useState(false);

  React.useEffect(() => {
    if (!shouldAutoFlipLanguage || autoFlipMs <= 0) {
      setShowUrduCopy(false);
      return;
    }

    const intervalId = setInterval(() => {
      setShowUrduCopy((prev) => !prev);
    }, autoFlipMs);

    return () => {
      clearInterval(intervalId);
    };
  }, [autoFlipMs, shouldAutoFlipLanguage]);

  if (isLoading) {
    return <LoadingSkeleton nightMode={nightMode} />;
  }

  const hadithDisplayLabel = showUrduCopy && hadithLabelUrduSafe
    ? hadithLabelUrduSafe
    : (hadithLabelSafe || hadithLabelUrduSafe);
  const verseDisplayLabel = showUrduCopy && verseLabelUrduSafe
    ? verseLabelUrduSafe
    : (verseLabelSafe || verseLabelUrduSafe);
  const hadithDisplayHint = showUrduCopy && hadithExpandHintUrduSafe
    ? hadithExpandHintUrduSafe
    : (hadithExpandHintSafe || hadithExpandHintUrduSafe);
  const verseDisplayHint = showUrduCopy && verseExpandHintUrduSafe
    ? verseExpandHintUrduSafe
    : (verseExpandHintSafe || verseExpandHintUrduSafe);

  const hasHadith = hadithLabelSafe.length > 0
    || hadithLabelUrduSafe.length > 0
    || hadithPreviewSafe.length > 0
    || hadithPreviewUrduSafe.length > 0
    || hadithSourceSafe.length > 0;
  const hadithDisplaySource = showUrduCopy && hadithSourceUrduSafe
    ? hadithSourceUrduSafe
    : (hadithSourceSafe || hadithSourceUrduSafe);
  const hasVerse = verseLabelSafe.length > 0
    || verseLabelUrduSafe.length > 0
    || versePreviewSafe.length > 0
    || versePreviewUrduSafe.length > 0
    || verseReferenceSafe.length > 0;

  return (
    <View style={styles.moduleRoot}>
      <View style={styles.moduleHeaderRow}>
        <View style={[styles.moduleHeaderBar, { backgroundColor: palette.heading }]} />
        <Text style={[styles.moduleHeaderText, { color: palette.heading }]}>Your Reminder</Text>
      </View>

      <View
        style={[
          styles.shell,
          {
            backgroundColor: palette.cardBg,
            borderColor: palette.cardBorder,
            shadowColor: palette.cardShadow,
          },
        ]}
      >
        {hasHadith || hasVerse ? (
          <View style={styles.tileGrid}>
            {hasHadith ? (
              <Pressable
                accessibilityRole="button"
                onPress={onPressHadith}
                style={({ pressed }) => [
                  styles.tile,
                  { borderColor: palette.cardBorder, backgroundColor: palette.hadithTint },
                  pressed && styles.tilePressed,
                ]}
              >
                <View style={styles.tileTitleRow}>
                  <MaterialIcons name="auto-stories" size={16} color={palette.heading} />
                  <Text
                    style={[
                      styles.tileTitle,
                      { color: palette.text },
                      hasUrduGlyphs(hadithDisplayLabel) && styles.tileTitleUrdu,
                    ]}
                    numberOfLines={2}
                  >
                    {hadithDisplayLabel}
                  </Text>
                </View>
                {!!hadithPreviewSafe && (
                  <Text style={[styles.tileHint, { color: palette.reference }]} numberOfLines={4}>{hadithPreviewSafe}</Text>
                )}
                {!!hadithPreviewUrduSafe && (
                  <Text style={[styles.tileHintUrdu, { color: palette.sheetSubText }]} numberOfLines={2}>{hadithPreviewUrduSafe}</Text>
                )}
                {!!hadithDisplaySource && (
                  <View style={[styles.tileSourcePill, { backgroundColor: palette.tileBadgeBg }]}>
                    <MaterialIcons name="link" size={12} color={palette.tileBadgeText} />
                    <Text
                      style={[
                        styles.tileSource,
                        { color: palette.tileBadgeText },
                        hasUrduGlyphs(hadithDisplaySource) && styles.tileSourceUrdu,
                      ]}
                      numberOfLines={1}
                    >
                      {hadithDisplaySource}
                    </Text>
                  </View>
                )}
                {!!hadithDisplayHint && (
                  <Text
                    style={[
                      styles.tileAction,
                      { color: palette.cta },
                      hasUrduGlyphs(hadithDisplayHint) && styles.tileActionUrdu,
                    ]}
                  >
                    {hadithDisplayHint}
                  </Text>
                )}
              </Pressable>
            ) : null}

            {hasVerse ? (
              <Pressable
                accessibilityRole="button"
                onPress={onPressVerse}
                style={({ pressed }) => [
                  styles.tile,
                  { borderColor: palette.cardBorder, backgroundColor: palette.verseTint },
                  pressed && styles.tilePressed,
                ]}
              >
                <View style={styles.tileTitleRow}>
                  <MaterialIcons name="menu-book" size={16} color={palette.heading} />
                  <Text
                    style={[
                      styles.tileTitle,
                      { color: palette.text },
                      hasUrduGlyphs(verseDisplayLabel) && styles.tileTitleUrdu,
                    ]}
                    numberOfLines={2}
                  >
                    {verseDisplayLabel}
                  </Text>
                </View>
                {!!versePreviewSafe && (
                  <Text style={[styles.tileHint, { color: palette.reference }]} numberOfLines={4}>{versePreviewSafe}</Text>
                )}
                {!!versePreviewUrduSafe && (
                  <Text style={[styles.tileHintUrdu, { color: palette.sheetSubText }]} numberOfLines={2}>{versePreviewUrduSafe}</Text>
                )}
                {!!verseReferenceSafe && (
                  <View style={[styles.tileSourcePill, { backgroundColor: palette.tileBadgeBg }]}>
                    <MaterialIcons name="link" size={12} color={palette.tileBadgeText} />
                    <Text style={[styles.tileSource, { color: palette.tileBadgeText }]} numberOfLines={1}>{verseReferenceSafe}</Text>
                  </View>
                )}
                {!!verseDisplayHint && (
                  <Text
                    style={[
                      styles.tileAction,
                      { color: palette.cta },
                      hasUrduGlyphs(verseDisplayHint) && styles.tileActionUrdu,
                    ]}
                  >
                    {verseDisplayHint}
                  </Text>
                )}
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyStateText, { color: palette.reference }]}>No sacred content available.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function SacredReadingSheet({
  visible,
  title,
  titleUrdu,
  narratorText,
  fullText,
  reference,
  referenceUrdu,
  secondaryText,
  showUrduToggle,
  onRequestUrduText,
  footerActionLabel,
  onFooterAction,
  secondaryFooterActionLabel,
  onSecondaryFooterAction,
  onClose,
  nightMode,
}: SacredReadingSheetProps) {
  const [languageMode, setLanguageMode] = React.useState<'english' | 'urdu'>('english');
  const [resolvedUrduText, setResolvedUrduText] = React.useState('');
  const [translatingUrdu, setTranslatingUrdu] = React.useState(false);
  const [textScale, setTextScale] = React.useState(1);

  React.useEffect(() => {
    if (!visible) return;
    setLanguageMode('english');
    setResolvedUrduText('');
    setTranslatingUrdu(false);
    setTextScale(1);
  }, [visible, title, fullText]);

  const supportsUrduToggle = showUrduToggle === true && !!onRequestUrduText;
  const titleUrduSafe = (titleUrdu ?? '').trim();
  const narratorSafe = (narratorText ?? '').trim();
  const displayTitle = languageMode === 'urdu' && titleUrduSafe
    ? titleUrduSafe
    : title;
  const displayText = languageMode === 'urdu' && resolvedUrduText ? resolvedUrduText : fullText;
  const referenceSafe = reference.trim();
  const referenceUrduSafe = (referenceUrdu ?? '').trim();
  const displayReference = languageMode === 'urdu' && referenceUrduSafe
    ? referenceUrduSafe
    : (referenceSafe || referenceUrduSafe);
  const sheetSegments = displayText.split(/\n{2,}/).map((segment) => segment.trim()).filter(Boolean);
  const arabicSegments = (secondaryText ?? '')
    .split(/\n{2,}/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  const clampedTextScale = Math.max(0.9, Math.min(1.3, textScale));
  const scaled = (size: number, line: number) => ({ fontSize: size * clampedTextScale, lineHeight: line * clampedTextScale });
  const atSmallest = clampedTextScale <= 0.9;
  const atLargest = clampedTextScale >= 1.3;

  const handleSelectEnglish = React.useCallback(() => {
    setLanguageMode('english');
  }, []);

  const handleSelectUrdu = React.useCallback(async () => {
    setLanguageMode('urdu');

    if (!onRequestUrduText || translatingUrdu || resolvedUrduText.trim()) {
      return;
    }

    setTranslatingUrdu(true);
    try {
      const translated = (await onRequestUrduText()).trim();
      if (translated) {
        setResolvedUrduText(translated);
      }
    } catch {
      // Keep English visible when translation is unavailable.
    } finally {
      setTranslatingUrdu(false);
    }
  }, [onRequestUrduText, resolvedUrduText, translatingUrdu]);

  const shared = [fullTextOf(sheetSegments), displayReference].filter(Boolean).join('\n\n');

  const handleCopy = async () => {
    try {
      const Clipboard = await import('expo-clipboard');
      await Clipboard.setStringAsync(shared);
      Alert.alert('Copied', 'You can now paste it anywhere.');
    } catch {
      // no-op
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: shared });
    } catch {
      // no-op
    }
  };

  const ink = { color: nightMode ? Night.text : Colors.textPrimary };
  const quiet = { color: nightMode ? Night.textSub : Colors.textSecondary };
  const line = { borderColor: nightMode ? Night.borderStrong : Colors.border };
  const iconColour = nightMode ? Night.text : Colors.forest;
  const waiting = translatingUrdu && languageMode === 'urdu' && !resolvedUrduText;
  const button = (label: string, icon: React.ReactNode, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [reader.tool, line, { backgroundColor: nightMode ? Night.surfaceAlt : Colors.surface }, (pressed || disabled) && reader.faded]}
    >
      {icon}
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={reader.overlay}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={reader.backdrop} />
        <View style={[reader.sheet, nightMode && { backgroundColor: Night.bg }]}>
          <View style={reader.header}>
            <Text
              accessibilityRole="header"
              style={[reader.title, nightMode && { color: Night.text }, hasUrduGlyphs(displayTitle) && reader.titleUrdu]}
            >
              {displayTitle}
            </Text>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={reader.close}>
              <MaterialIcons name="close" size={24} color={iconColour} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={reader.content} keyboardShouldPersistTaps="handled" nestedScrollEnabled style={reader.scroll}>
            {supportsUrduToggle ? (
              <Segments
                night={nightMode}
                onChange={(value) => { if (value === 'urdu') void handleSelectUrdu(); else handleSelectEnglish(); }}
                options={[{ value: 'english', label: 'English' }, { value: 'urdu', label: 'اردو', urdu: true }]}
                value={languageMode}
              />
            ) : null}

            {arabicSegments.map((segment, index) => (
              <Text key={`arabic-${index}`} style={[reader.arabic, ink, scaled(27, 60)]}>{segment}</Text>
            ))}

            {narratorSafe ? <Text style={[reader.narrator, quiet]}>{narratorSafe}</Text> : null}
            {waiting ? <ActivityIndicator color={iconColour} /> : null}
            {sheetSegments.map((segment, index) => (
              <Text key={`text-${index}`} style={[reader.body, ink, hasUrduGlyphs(segment) ? [reader.urdu, scaled(22, 48)] : scaled(17, 28)]}>{segment}</Text>
            ))}
            {displayReference ? (
              <Text style={[reader.reference, quiet, hasUrduGlyphs(displayReference) && reader.referenceUrdu]}>{displayReference}</Text>
            ) : null}
          </ScrollView>

          <View style={[reader.footer, line]}>
            <View style={reader.tools}>
              {button('Smaller text', <Text style={[reader.small, { color: iconColour }]}>A</Text>, () => setTextScale(Math.max(0.9, Number((textScale - 0.1).toFixed(2)))), atSmallest)}
              {button('Larger text', <Text style={[reader.large, { color: iconColour }]}>A</Text>, () => setTextScale(Math.min(1.3, Number((textScale + 0.1).toFixed(2)))), atLargest)}
              {button('Copy', <MaterialIcons name="content-copy" size={20} color={iconColour} />, () => { void handleCopy(); })}
              {button('Share', <MaterialIcons name="share" size={20} color={iconColour} />, () => { void handleShare(); })}
            </View>
            {footerActionLabel && onFooterAction ? (
              <Pressable accessibilityRole="button" onPress={onFooterAction} style={({ pressed }) => [reader.action, pressed && reader.faded]}>
                <Text style={reader.actionText}>{footerActionLabel}</Text>
              </Pressable>
            ) : null}
            {secondaryFooterActionLabel && onSecondaryFooterAction ? (
              <Pressable accessibilityRole="button" onPress={() => onSecondaryFooterAction(languageMode)} style={({ pressed }) => [reader.action, pressed && reader.faded]}>
                <Text style={reader.actionText}>{secondaryFooterActionLabel}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const fullTextOf = (segments: string[]) => segments.join('\n\n');

const reader = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(13,22,19,0.6)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: Colors.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 8, paddingTop: 8 },
  title: { flex: 1, ...Typography.titleLarge, color: Colors.forest },
  titleUrdu: { fontFamily: 'UrduNastaliq', fontSize: 20, lineHeight: 44, textAlign: 'right', writingDirection: 'rtl' },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 16, paddingHorizontal: 18, paddingTop: 6, paddingBottom: 20 },
  arabic: { fontFamily: HOMEPAGE.text.arabic, textAlign: 'right', writingDirection: 'rtl' },
  narrator: { fontSize: 15.5, lineHeight: 23 },
  body: {},
  urdu: { fontFamily: 'UrduNastaliq', textAlign: 'right', writingDirection: 'rtl' },
  reference: { fontSize: 14.5, lineHeight: 21 },
  referenceUrdu: { fontFamily: 'UrduNastaliq', fontSize: 17, lineHeight: 40, textAlign: 'right', writingDirection: 'rtl' },
  footer: { gap: 10, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28, borderTopWidth: StyleSheet.hairlineWidth },
  tools: { flexDirection: 'row', gap: 8 },
  tool: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1 },
  small: { width: 40, fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  large: { width: 40, fontFamily: Fonts.semibold, fontSize: 22, lineHeight: 30, textAlign: 'center' },
  faded: { opacity: 0.5 },
  action: { minHeight: 50, justifyContent: 'center', borderRadius: Radius.md, backgroundColor: Colors.primary },
  actionText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 16, lineHeight: 22, textAlign: 'center' },
});

const styles = StyleSheet.create({
  moduleRoot: {
    marginTop: 4,
    marginBottom: 8,
  },
  moduleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  moduleHeaderBar: {
    width: 3,
    height: 11,
    borderRadius: 2,
  },
  moduleHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  shell: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 6,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 6px 20px rgba(37,31,16,0.08)' }
      : {
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.08,
          shadowRadius: 20,
        }),
    elevation: 3,
  },
  cardRow: {
    width: '100%',
  },
  tileGrid: {
    flexDirection: 'column',
    gap: 10,
  },
  tile: {
    width: '100%',
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 12,
    minHeight: 138,
    justifyContent: 'flex-start',
  },
  tilePressed: {
    opacity: 0.82,
  },
  tileTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  tileTitle: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    flexShrink: 1,
  },
  tileTitleUrdu: {
    marginTop: 1,
    fontSize: 15,
    lineHeight: 19,
    fontFamily: 'UrduNastaliqBold',
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  tileHint: {
    marginTop: 7,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
  },
  tileHintUrdu: {
    marginTop: 6,
    fontSize: 18,
    lineHeight: 28,
    fontFamily: 'UrduNastaliqBold',
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  tileSourcePill: {
    marginTop: 8,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  tileSource: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  tileSourceUrdu: {
    fontFamily: 'UrduNastaliqBold',
    writingDirection: 'rtl',
    textAlign: 'right',
    lineHeight: 18,
  },
  tileAction: {
    marginTop: 'auto',
    paddingTop: 12,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  tileActionUrdu: {
    marginTop: 'auto',
    paddingTop: 8,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'UrduNastaliqBold',
    writingDirection: 'rtl',
    textAlign: 'right',
    letterSpacing: 0,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    minHeight: 128,
  },
  emptyStateText: {
    fontSize: 14,
    fontWeight: '500',
  },
  skeletonShell: {
    alignItems: 'stretch',
  },
  skeletonPanel: {
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  skeletonLine: {
    borderRadius: Radius.md,
  },
  skeletonHeading: {
    width: '56%',
    height: 14,
    marginBottom: 12,
  },
  skeletonBodyWide: {
    width: '95%',
    height: 14,
    marginBottom: 8,
  },
  skeletonBodyShort: {
    width: '72%',
    height: 14,
    marginBottom: 12,
  },
  skeletonHint: {
    width: '28%',
    height: 12,
  },
});