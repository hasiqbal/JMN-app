import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { HomeLayout } from '@/components/home/homeLayout';
import { FIXED_AREA_MAX_SCALE, font, SHADOW_ROOM, skyShadow, tabular } from '@/components/home/homeText';
import { useAppActive } from '@/hooks/useAppActive';
import { formatCountdown, speakCountdown, type HomeMoment } from '@/services/homePrayerView';

/** Keeps its own clock, so only these few characters redraw each second. */
function Countdown({ target }: { target: Date }) {
  const active = useAppActive();
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, [active, target]);
  return <Text style={tabular}>{formatCountdown(target, now)}</Text>;
}

type Props = { moment: HomeMoment | null; layout: HomeLayout; error: string | null };

/**
 * The next time on the left and how long is left on the right. What follows it, and any
 * note about prayer now, are on a quieter row under a thin line.
 */
export const HeroStatus = React.memo(function HeroStatus({ moment, layout, error }: Props) {
  const text = { maxFontSizeMultiplier: FIXED_AREA_MAX_SCALE } as const;
  if (!moment) {
    return (
      <Text {...text} style={[styles.text, styles.message]}>
        {error ? 'Prayer times could not be loaded. Pull down to try again.' : 'Loading prayer times…'}
      </Text>
    );
  }

  const { title, mainTime, countdown, footer, footerText, space } = layout;
  return (
    <View
      accessible
      style={{ marginTop: space }}
      accessibilityRole="header"
      accessibilityLabel={[
        `${moment.title} ${moment.titleRest} ${moment.time}`,
        moment.inProgress ? 'Jamaat has started' : moment.target ? `in ${speakCountdown(moment.target, new Date())}` : '',
        `${moment.line} ${moment.lineStrong}`,
        moment.status,
      ].join('. ')}
    >
      <Text
        {...text}
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[styles.text, styles.title, { fontSize: title, lineHeight: title * 1.35 }]}
      >
        {`${moment.title} ${moment.titleRest}`.trim()}
      </Text>
      <View style={styles.line}>
        <Text
          {...text}
          numberOfLines={1}
          style={[styles.text, styles.time, { fontSize: mainTime, lineHeight: mainTime, letterSpacing: mainTime * -0.03, minWidth: mainTime * 2.86 + SHADOW_ROOM * 2 }]}
        >
          {moment.time}
        </Text>
        {moment.inProgress || moment.target ? (
          <View style={[styles.side, { paddingBottom: mainTime * 0.1 }]}>
            <Text {...text} adjustsFontSizeToFit numberOfLines={1} style={[styles.text, styles.countdown, { fontSize: countdown, lineHeight: countdown * 1.3 }]}>
              {moment.target && !moment.inProgress ? <>In <Countdown key={moment.target.getTime()} target={moment.target} /></> : 'Jamaat now'}
            </Text>
          </View>
        ) : null}
      </View>
      {moment.line || moment.status ? (
        <View style={[styles.footer, { height: footer }]}>
          <View style={styles.rule} />
          <Text {...text} adjustsFontSizeToFit numberOfLines={1} style={[styles.text, styles.next, { fontSize: footerText }]}>
            {moment.line} <Text style={styles.nextTime}>{moment.lineStrong}</Text>
          </Text>
          {moment.status ? (
            <Text {...text} adjustsFontSizeToFit numberOfLines={1} style={[styles.text, styles.status, { fontSize: footerText }]}>{moment.status}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  text: { ...font.medium, ...skyShadow, color: '#ffffff', includeFontPadding: false },
  line: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  title: { ...font.serif },
  time: { ...tabular, marginLeft: -SHADOW_ROOM - 2 },
  // The column, not each line, reaches out for the shadow, so the text keeps its full width.
  side: { flex: 1, marginHorizontal: -SHADOW_ROOM },
  countdown: { textAlign: 'right', marginHorizontal: 0 },
  footer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  rule: { position: 'absolute', top: 7, left: 0, right: 0, height: 1, backgroundColor: '#ffffff59' },
  next: { ...tabular, flex: 1.45, lineHeight: 22 },
  nextTime: { ...font.bold },
  status: { flex: 1, lineHeight: 22, textAlign: 'right' },
  message: { fontSize: 16.5, lineHeight: 25, paddingTop: SHADOW_ROOM + 12 },
});
