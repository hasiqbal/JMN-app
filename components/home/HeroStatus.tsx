import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import type { HomeLayout } from '@/components/home/homeLayout';
import { FIXED_AREA_MAX_SCALE, font, skyShadow, tabular } from '@/components/home/homeText';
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
  return <Text style={[font.bold, tabular]}>{formatCountdown(target, now)}</Text>;
}

type Props = { moment: HomeMoment | null; layout: HomeLayout; error: string | null };

export const HeroStatus = React.memo(function HeroStatus({ moment, layout, error }: Props) {
  const oneLine = layout.oneLineStatus;
  const size = oneLine ? 16 : HOMEPAGE.text.countdown;
  // The short version drops "Asr now, " because the timetable highlight already says it.
  const line = moment && oneLine
    ? moment.line.replace(/^.+ now, (.)/, (_, first: string) => first.toUpperCase())
    : moment?.line ?? '';

  const status = moment?.inProgress
    ? <Text style={font.bold}>Jamaat has started</Text>
    : moment?.target
      ? <>in <Countdown key={moment.target.getTime()} target={moment.target} /></>
      : null;
  const next = moment ? (
    <>
      {line}
      {moment.lineStrong ? <Text style={[font.bold, tabular]}>{line ? ' ' : ''}{moment.lineStrong}</Text> : null}
    </>
  ) : null;
  const text = { maxFontSizeMultiplier: FIXED_AREA_MAX_SCALE, numberOfLines: 1, adjustsFontSizeToFit: true } as const;

  return (
    <View style={{ height: layout.heroHeight, paddingTop: layout.heroPaddingTop }}>
      {moment ? (
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={[
            `${moment.title} ${moment.titleRest} ${moment.time}`,
            moment.inProgress ? 'Jamaat has started' : moment.target ? `in ${formatCountdown(moment.target, new Date())}` : '',
            `${moment.line} ${moment.lineStrong}`,
          ].join('. ')}
        >
          <Text {...text} style={[styles.text, { fontSize: layout.prayerName, lineHeight: layout.prayerName * 1.16 }]}>
            <Text style={font.bold}>{moment.title}</Text>
            {moment.titleRest ? ` ${moment.titleRest}` : ''}
          </Text>
          <Text
            {...text}
            style={[styles.text, styles.time, {
              fontSize: layout.mainTime,
              lineHeight: layout.mainTime * 0.93,
              letterSpacing: layout.mainTime * -0.03,
            }]}
          >
            {moment.time}
          </Text>
          <Text {...text} style={[styles.text, styles.status, { fontSize: size, lineHeight: size * (oneLine ? 1.5 : 1.3) }]}>
            {status}
            {oneLine && line ? <Text style={styles.oneLineGap}>{' \u00a0\u00a0 '}{next}</Text> : null}
          </Text>
          {!oneLine ? <Text {...text} style={[styles.text, styles.next]}>{next}</Text> : null}
        </View>
      ) : (
        <Text style={[styles.text, styles.status, styles.message]}>
          {error ? 'Prayer times could not be loaded. Pull down to try again.' : 'Loading prayer times…'}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  text: { ...font.regular, ...skyShadow, color: '#ffffff', textAlign: 'center', includeFontPadding: false, paddingHorizontal: 12 },
  time: { ...font.semi, fontVariant: ['lining-nums', 'proportional-nums'] },
  status: { fontSize: HOMEPAGE.text.countdown },
  oneLineGap: { fontSize: 15.5 },
  next: { ...font.regular, fontSize: HOMEPAGE.text.nextLine, lineHeight: 23 },
  message: { paddingTop: 40, paddingHorizontal: 40, lineHeight: 27 },
});
