import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import type { HomeLayout } from '@/components/home/homeLayout';
import { FIXED_AREA_MAX_SCALE, font, SHADOW_ROOM, skyShadow, tabular } from '@/components/home/homeText';
import { formatCountdown, type HomeMoment } from '@/services/homePrayerView';

/** Keeps its own clock, so only these few characters redraw each second. */
function Countdown({ target }: { target: Date }) {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, [target]);
  return <Text style={tabular}>{formatCountdown(target, now)}</Text>;
}

type Props = { moment: HomeMoment | null; layout: HomeLayout; error: string | null };

/** The next jamaat on the left, how long is left on the right, both sitting on one line. */
export const HeroStatus = React.memo(function HeroStatus({ moment, layout, error }: Props) {
  const text = { maxFontSizeMultiplier: FIXED_AREA_MAX_SCALE } as const;
  if (!moment) {
    return (
      <Text {...text} style={[styles.text, styles.message]}>
        {error ? 'Prayer times could not be loaded. Pull down to try again.' : 'Loading prayer times…'}
      </Text>
    );
  }

  // The timetable already marks the current prayer, so "Asr now, Jamaat was" becomes "Jamaat was".
  const line = moment.line.replace(/^.+ now, (.)/, (_, first: string) => first.toUpperCase());
  const { title, mainTime } = layout;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={[
        `${moment.title} ${moment.titleRest} ${moment.time}`,
        moment.inProgress ? 'Jamaat has started' : moment.target ? `in ${formatCountdown(moment.target, new Date())}` : '',
        `${moment.line} ${moment.lineStrong}`,
      ].join('. ')}
    >
      <Text {...text} numberOfLines={1} style={[styles.text, font.serif, { fontSize: title, lineHeight: title * 1.35 }]}>
        {`${moment.title} ${moment.titleRest}`.trim()}
      </Text>
      <View style={styles.line}>
        <Text
          {...text}
          numberOfLines={1}
          style={[styles.text, styles.time, { fontSize: mainTime, lineHeight: mainTime, letterSpacing: mainTime * -0.025 }]}
        >
          {moment.time}
        </Text>
        <View style={[styles.side, { paddingBottom: mainTime * 0.13 }]}>
          {moment.inProgress || moment.target ? (
            <Text {...text} adjustsFontSizeToFit numberOfLines={1} style={[styles.text, styles.countdown]}>
              {moment.target && !moment.inProgress ? <>in <Countdown key={moment.target.getTime()} target={moment.target} /></> : 'Jamaat has started'}
            </Text>
          ) : null}
          {line ? (
            <Text {...text} numberOfLines={2} style={[styles.text, styles.next]}>
              {line} {moment.lineStrong}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  text: { ...font.regular, ...skyShadow, color: '#ffffff', includeFontPadding: false },
  line: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  time: { fontVariant: ['lining-nums'], marginLeft: -SHADOW_ROOM - 2 },
  // The column, not each line, reaches out for the shadow, so the text keeps its full width.
  side: { flexShrink: 1, marginHorizontal: -SHADOW_ROOM },
  countdown: { fontSize: HOMEPAGE.text.countdown, lineHeight: 25, textAlign: 'right', marginHorizontal: 0 },
  next: { fontSize: HOMEPAGE.text.nextLine, lineHeight: 21, textAlign: 'right', marginHorizontal: 0, color: '#ffffffe6' },
  message: { fontSize: 18, lineHeight: 25, paddingTop: SHADOW_ROOM + 12 },
});
