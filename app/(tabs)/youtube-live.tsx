import React, { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import ExternalLink from 'lucide-react-native/dist/esm/icons/external-link';
import Tv from 'lucide-react-native/dist/esm/icons/tv';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { APP_CONFIG } from '@/constants/config';
import { Colors, Fonts, Night, Radius, Typography } from '@/constants/theme';
import { useJmnLiveStatus } from '@/hooks/useJmnLiveStatus';
import { useAppTheme } from '@/hooks/useAppTheme';

export default function YouTubeLiveScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isLive } = useJmnLiveStatus();
  const { darkMode: night } = useAppTheme();

  const openYouTube = useCallback(() => {
    Linking.openURL(APP_CONFIG.youtubeStreamUrl).catch(() => {
      Linking.openURL(APP_CONFIG.youtubeChannelUrl).catch(() => {});
    });
  }, []);

  const closeScreen = useCallback(() => {
    router.replace('/stream');
  }, [router]);

  return (
    <View style={[styles.screen, night && styles.screenNight, { paddingTop: insets.top }]}>
      <ScreenHeader night={night} onBack={closeScreen} title="YouTube live" />
      <View style={styles.content}>
        <View style={[styles.picture, night && styles.pictureNight]}>
          <Tv color={night ? Night.gold : Colors.gold} size={52} strokeWidth={1.4} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, night && styles.textNight]}>{isLive ? 'We are live now' : 'No live stream right now'}</Text>
        <Text style={[styles.note, night && styles.noteNight]}>
          {isLive ? 'Tap below to watch on our official YouTube page.' : 'Our streams and past videos are on our official YouTube page.'}
        </Text>
        <Pressable accessibilityRole="link" onPress={openYouTube} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Text style={styles.buttonText}>{isLive ? 'Watch live on YouTube' : 'Open YouTube'}</Text>
          <ExternalLink color="#ffffff" size={19} strokeWidth={1.75} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  screenNight: { backgroundColor: Night.bg },
  content: { flex: 1, justifyContent: 'center', gap: 10, paddingHorizontal: 24, paddingBottom: 40 },
  picture: { alignSelf: 'center', width: 112, height: 88, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg, backgroundColor: Colors.goldSoft, marginBottom: 8 },
  pictureNight: { backgroundColor: Night.surfaceAlt },
  title: { ...Typography.titleLarge, color: Colors.forest, textAlign: 'center' },
  textNight: { color: Night.text },
  note: { color: Colors.textSecondary, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  noteNight: { color: Night.textSub },
  button: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 14, borderRadius: Radius.md, backgroundColor: Colors.primary },
  buttonText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 16, lineHeight: 22 },
  pressed: { opacity: 0.6 },
});
