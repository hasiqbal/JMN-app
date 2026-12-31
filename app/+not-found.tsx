import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import { Colors, Fonts, Night, Radius, Typography } from '@/constants/theme';
import { useNightMode } from '@/hooks/useNightMode';

export default function NotFoundScreen() {
  const insets = useSafeAreaInsets();
  const { nightMode: night } = useNightMode();
  return (
    <View style={[styles.screen, night && styles.screenNight, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Text accessibilityRole="header" style={[styles.title, night && styles.titleNight]}>We could not find that page</Text>
      <Text style={[styles.note, night && styles.noteNight]}>The link may be old. You can carry on from the homepage.</Text>
      <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>Go to the homepage</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 10, paddingHorizontal: 24, backgroundColor: Colors.background },
  screenNight: { backgroundColor: Night.bg },
  title: { ...Typography.titleLarge, color: Colors.forest, textAlign: 'center' },
  titleNight: { color: Night.text },
  note: { color: Colors.textSecondary, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  noteNight: { color: Night.textSub },
  button: { minHeight: 50, justifyContent: 'center', marginTop: 14, borderRadius: Radius.md, backgroundColor: Colors.primary },
  buttonText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 16, lineHeight: 22, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
