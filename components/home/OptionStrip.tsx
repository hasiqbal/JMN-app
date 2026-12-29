import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font } from '@/components/home/homeText';

type Option = { key: string; label: string; hint: string; flex?: number; selected?: boolean; onPress: () => void };

/** One control divided by fine lines, for dark green areas. Add `selected` to make it a choice. */
export function OptionStrip({ options, style }: { options: Option[]; style?: StyleProp<ViewStyle> }) {
  const isChoice = options.some((option) => option.selected !== undefined);
  return (
    <View accessibilityRole={isChoice ? 'radiogroup' : undefined} style={[styles.strip, style]}>
      {options.map((option, index) => (
        <Pressable
          key={option.key}
          accessibilityLabel={option.hint}
          accessibilityRole={isChoice ? 'radio' : 'button'}
          accessibilityState={isChoice ? { checked: !!option.selected } : undefined}
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={option.onPress}
          style={({ pressed }) => [
            styles.option,
            { flex: option.flex ?? 1 },
            pressed && styles.pressed,
            option.selected && styles.selected,
          ]}
        >
          {index > 0 && !option.selected && !options[index - 1].selected ? <View style={styles.divider} /> : null}
          <Text
            maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE}
            numberOfLines={1}
            style={[styles.label, option.selected && styles.labelSelected]}
          >
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const { colours, donation } = HOMEPAGE;
const quiet = donation.controlStyle === 'quiet';
const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    height: donation.controlHeight,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: quiet ? '#ffffff14' : colours.gold,
  },
  option: { alignItems: 'center', justifyContent: 'center' },
  divider: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 1, backgroundColor: quiet ? '#ffffff2e' : '#15291f40' },
  pressed: { backgroundColor: quiet ? '#ffffff1f' : '#15291f1f' },
  selected: { backgroundColor: quiet ? colours.goldLight : colours.ivory },
  label: { ...font.bold, color: quiet ? colours.goldLight : colours.goldText, fontSize: 16.5, includeFontPadding: false },
  labelSelected: { color: quiet ? colours.goldText : colours.emerald },
});
