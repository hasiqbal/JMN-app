import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Colors, Fonts, Night, Radius } from '@/constants/theme';

type Option<T extends string> = { value: T; label: string; urdu?: boolean };

/** Two or three choices side by side, one always on. */
export function Segments<T extends string>({ options, value, onChange, night, style }: {
  options: readonly Option<T>[]; value: T; onChange: (value: T) => void; night?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segments, night && styles.segmentsNight, style]}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, on && styles.on]}
          >
            <Text adjustsFontSizeToFit maxFontSizeMultiplier={options.length > 2 ? 1.1 : 1.3} minimumFontScale={0.8} numberOfLines={1} style={[styles.segmentText, night && styles.textNight, option.urdu && styles.urdu, on && styles.onText]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One of several choices in a row or a scrolling strip. */
export function Chip({ label, selected, onPress, night, icon, urdu }: {
  label: string; selected?: boolean; onPress: () => void; night?: boolean; urdu?: boolean;
  icon?: (colour: string) => React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, night && styles.chipNight, selected && styles.chipOn, pressed && styles.pressed]}
    >
      {icon?.(selected ? '#ffffff' : night ? Night.textSub : Colors.forest)}
      <Text maxFontSizeMultiplier={1.3} style={[styles.chipText, night && styles.textNight, urdu && styles.urdu, selected && styles.onText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.md, backgroundColor: Colors.band },
  segmentsNight: { backgroundColor: Night.surfaceAlt },
  segment: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: Radius.sm },
  on: { backgroundColor: Colors.forest },
  segmentText: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 15.5, lineHeight: 21, textAlign: 'center' },
  textNight: { color: Night.text },
  onText: { color: '#ffffff' },
  urdu: { fontFamily: 'UrduNastaliq', fontSize: 18, lineHeight: 36 },
  chip: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 14,
    borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface,
  },
  chipNight: { backgroundColor: Night.surfaceAlt, borderColor: Night.borderStrong },
  chipOn: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  chipText: { fontFamily: Fonts.medium, color: Colors.textPrimary, fontSize: 15, lineHeight: 20 },
  pressed: { opacity: 0.6 },
});
