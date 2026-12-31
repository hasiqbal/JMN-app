/** The scrolling row of prayers at the top of the adhkar screen. */
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Chip } from '@/components/ui/Choice';
import { Colors, Night } from '@/constants/theme';
import { PrayerTimeId, PRAYER_TIMES } from '@/types/duasTypes';

interface Props {
  selected: PrayerTimeId;
  onSelect: (t: PrayerTimeId) => void;
  nightMode: boolean;
}

export function PrayerTimeChipBar({ selected, onSelect, nightMode }: Props) {
  const strip = React.useRef<ScrollView>(null);
  const places = React.useRef<Partial<Record<PrayerTimeId, number>>>({});
  const show = React.useCallback(() => {
    const x = places.current[selected];
    if (x !== undefined) strip.current?.scrollTo({ x: Math.max(0, x - 56), animated: false });
  }, [selected]);

  // Keep the chosen prayer in view, even when it is the last in the row.
  React.useEffect(show, [show]);

  return (
    <View style={[styles.wrap, nightMode && styles.wrapNight]}>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={show} contentContainerStyle={styles.scroll}>
        {PRAYER_TIMES.map((prayer) => (
          <View key={prayer.id} onLayout={(event) => { places.current[prayer.id] = event.nativeEvent.layout.x; if (prayer.id === selected) show(); }}>
            <Chip
              icon={(colour) => <MaterialIcons name={prayer.icon as any} size={18} color={colour} />}
              label={prayer.label}
              night={nightMode}
              onPress={() => onSelect(prayer.id)}
              selected={selected === prayer.id}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border, backgroundColor: Colors.background },
  wrapNight: { borderBottomColor: Night.border, backgroundColor: Night.bg },
  scroll: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
});
