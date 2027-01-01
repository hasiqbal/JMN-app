import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CountdownTicker } from '@/components/home/CountdownTicker';
import type { HomeLayout } from '@/components/home/homeLayout';
import { FIXED_AREA_MAX_SCALE, font, SHADOW_ROOM, skyShadow, tabular } from '@/components/home/homeText';
import { ProgressLine } from '@/components/home/ProgressLine';
import { RollingText } from '@/components/home/RollingText';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { speakCountdown, type HomeMoment } from '@/services/homePrayerView';

type Props = {
  moment: HomeMoment | null;
  layout: HomeLayout;
  error: string | null;
  fontScale: number;
  /** False while the page is hidden, so the clock and the line can rest. */
  running: boolean;
};

const limit = { maxFontSizeMultiplier: FIXED_AREA_MAX_SCALE } as const;

/** What is coming, when, and how long is left; the progress line; then what comes after it. */
export const HeroStatus = React.memo(function HeroStatus({ moment, layout, error, fontScale, running }: Props) {
  const still = useReducedMotion();
  if (!moment) {
    return (
      <Text {...limit} style={[styles.text, styles.message]}>
        {error ? 'Prayer times could not be loaded. Pull down to try again.' : 'Loading prayer times…'}
      </Text>
    );
  }

  const { title, mainTime, countdown, footer, footerText, space, wordsWidth } = layout;
  const clockWidth = mainTime * 2.78 * Math.max(1, Math.min(fontScale, FIXED_AREA_MAX_SCALE));
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={[
        `${moment.title} ${moment.time}`,
        moment.target ? `in ${speakCountdown(moment.target, new Date())}` : '',
        `${moment.label} ${moment.value}`.trim(),
      ].filter(Boolean).join('. ')}
      style={{ marginTop: space }}
    >
      <RollingText {...limit} adjustsFontSizeToFit boxStyle={styles.box} numberOfLines={1} still={still} style={[styles.text, styles.title, { fontSize: title, lineHeight: title * 1.3 }]} travel={8}>
        {moment.title}
      </RollingText>
      <View style={styles.line}>
        <RollingText
          {...limit}
          boxStyle={[styles.clock, { width: clockWidth + 24, marginRight: -24 }]}
          numberOfLines={1}
          still={still}
          style={[styles.text, styles.time, { fontSize: mainTime, lineHeight: mainTime, letterSpacing: mainTime * -0.03 }]}
          travel={10}
        >
          {moment.time}
        </RollingText>
        {moment.target ? (
          <View style={{ paddingBottom: mainTime * 0.08 }}>
            <CountdownTicker fontScale={fontScale} maxWidth={wordsWidth - clockWidth - 4} running={running} size={countdown} still={still} target={moment.target} />
          </View>
        ) : null}
      </View>
      <View style={[styles.footer, { height: footer }]}>
        <ProgressLine from={moment.from} running={running} still={still} target={moment.target} width={wordsWidth} />
        <View style={styles.after}>
          <RollingText {...limit} adjustsFontSizeToFit boxStyle={styles.label} numberOfLines={1} still={still} style={[styles.text, styles.afterText, { fontSize: footerText }]} travel={6}>
            {moment.label}
          </RollingText>
          {moment.value ? (
            <RollingText {...limit} adjustsFontSizeToFit boxStyle={styles.value} numberOfLines={1} still={still} style={[styles.text, styles.afterText, styles.valueText, { fontSize: footerText }]} travel={6}>
              {moment.value}
            </RollingText>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  text: { ...font.medium, ...skyShadow, marginHorizontal: 0, color: '#ffffff', includeFontPadding: false },
  // The box, not the text, reaches out for the shadow, so the words keep their full width.
  box: { marginHorizontal: -SHADOW_ROOM },
  clock: { marginLeft: -SHADOW_ROOM - 2 },
  title: { ...font.serif },
  line: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  time: { ...tabular },
  footer: { paddingTop: 5 },
  after: { flexDirection: 'row', gap: 12, marginTop: 4 },
  label: { flex: 1.5, marginLeft: -SHADOW_ROOM },
  value: { flex: 1, marginRight: -SHADOW_ROOM },
  afterText: { lineHeight: 21 },
  valueText: { ...font.bold, ...tabular, textAlign: 'right' },
  message: { marginHorizontal: -SHADOW_ROOM, fontSize: 16.5, lineHeight: 25, paddingTop: SHADOW_ROOM + 12 },
});
