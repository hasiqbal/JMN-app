import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left';
import { Text } from '@/components/ui/Text';
import { Colors, Fonts, Icon, Night, Spacing, TOUCH } from '@/constants/theme';

type Props = {
  title: string;
  note?: string;
  night?: boolean;
  onBack?: () => void;
  /** Buttons at the right-hand end. */
  children?: React.ReactNode;
};

/** The top of every screen except the homepage. */
export function ScreenHeader({ title, note, night, onBack, children }: Props) {
  // A long name beside buttons takes two lines rather than being cut short.
  const long = !note && title.length > 12 && Boolean(children);
  return (
    <View style={[styles.header, night && styles.headerNight]}>
      {onBack ? (
        <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <ArrowLeft color={night ? Night.text : Colors.forest} size={Icon.size + 1} strokeWidth={Icon.stroke} />
        </Pressable>
      ) : null}
      <View style={styles.words}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} numberOfLines={note ? 1 : 2} style={[styles.title, long && styles.titleLong, night && styles.titleNight]}>{title}</Text>
        {note ? <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[styles.note, night && styles.noteNight]}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** A round-cornered icon button for the header and toolbars. */
export function HeaderButton({ label, night, onPress, disabled, children }: {
  label: string; night?: boolean; onPress: () => void; disabled?: boolean; children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, night && styles.buttonNight, (pressed || disabled) && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: Spacing.md, paddingVertical: 6,
    backgroundColor: Colors.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border,
  },
  headerNight: { backgroundColor: Night.bg, borderBottomColor: Night.border },
  back: { width: TOUCH, height: TOUCH, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  title: { fontFamily: Fonts.heading, color: Colors.forest, fontSize: 23, lineHeight: 31, ...(Platform.OS === 'android' ? { includeFontPadding: false } : null) },
  titleLong: { fontSize: 19, lineHeight: 24 },
  titleNight: { color: Night.text },
  note: { color: Colors.textSecondary, fontSize: 14, lineHeight: 19 },
  noteNight: { color: Night.textSub },
  button: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10,
    borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface,
  },
  buttonNight: { borderColor: Night.borderStrong, backgroundColor: Night.surfaceAlt },
  pressed: { opacity: 0.55 },
});
