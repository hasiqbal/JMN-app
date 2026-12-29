import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import { PressScale } from '@/components/home/PressScale';

const { emerald } = HOMEPAGE.colours;

export const WirdBand = React.memo(function WirdBand() {
  const router = useRouter();
  const { title, message } = HOMEPAGE.wird;
  return (
    <View style={styles.band}>
      <View style={styles.pattern}>
        <Image source={HOMEPAGE.lattice} style={styles.lattice} contentFit="cover" contentPosition="right" />
        <LinearGradient colors={[emerald, `${emerald}00`]} end={{ x: 1, y: 0 }} start={{ x: 0, y: 0 }} style={StyleSheet.absoluteFill} />
      </View>
      <PressScale accessibilityLabel={`${title}. ${message}`} onPress={() => router.push('/(tabs)/my-daily-wird')} style={styles.row}>
        <View style={styles.words}>
          <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.title}>{title}</Text>
          <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.message}>{message}</Text>
        </View>
        <ChevronRight color="#ffffff" size={24} strokeWidth={1.75} />
      </PressScale>
    </View>
  );
});

const styles = StyleSheet.create({
  band: { backgroundColor: emerald, overflow: 'hidden' },
  pattern: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 230 },
  lattice: { ...StyleSheet.absoluteFillObject, opacity: 0.26 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: HOMEPAGE.spacing.side, paddingVertical: 27 },
  words: { flex: 1 },
  title: { ...font.bold, color: '#ffffff', fontSize: 23, lineHeight: 29, letterSpacing: -0.3 },
  message: { ...font.regular, color: '#d3e4db', fontSize: 16, lineHeight: 21, marginTop: 2 },
});
