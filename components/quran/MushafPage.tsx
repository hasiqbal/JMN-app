import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Text } from '@/components/ui/Text';
import type { MushafLayout } from '@/constants/mushafJuzPages';
import { getPageShift } from '@/constants/mushafPageShift';
import { Colors, Fonts, Night } from '@/constants/theme';
import { getCachedQuranPageUri } from '@/services/quranPageCacheService';

/** Width of a scanned page divided by its height. */
const PAGE_SHAPE = 2 / 3;

type Props = {
  mushaf: MushafLayout;
  /** Counts from zero. */
  page: number;
  printedPage: number;
  /** The page in view, moving through fractions while a page is being turned. */
  position: SharedValue<number>;
  /** Changing this draws the picture again. */
  refresh: number;
  nightMode: boolean;
  width: number;
  height: number;
};

/** One page, placed beside its neighbours. The next page is on the left, as in a printed Quran. */
export const MushafPage = React.memo(function MushafPage({ mushaf, page, printedPage, position, refresh, nightMode, width, height }: Props) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let left = false;
    setFailed(false);
    getCachedQuranPageUri(mushaf, page)
      .then((next) => { if (!left) setUri(next); })
      .catch(() => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, [mushaf, page, refresh]);

  const place = useAnimatedStyle(() => ({ transform: [{ translateX: (position.value - page) * width }] }));
  const shift = getPageShift(mushaf, printedPage) * Math.min(width, height * PAGE_SHAPE);
  const ink = { color: nightMode ? Night.text : Colors.textPrimary };

  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, place]}>
      {uri ? (
        <Image
          accessibilityLabel={`Quran, page ${printedPage}`}
          contentFit="contain"
          key={refresh}
          source={{ uri }}
          style={[styles.picture, { transform: [{ translateX: shift }] }]}
        />
      ) : (
        <View style={styles.message}>
          {failed ? (
            <>
              <Text style={[styles.title, ink]}>This page could not be loaded</Text>
              <Text style={[styles.words, ink]}>Please check your internet and open the page again.</Text>
            </>
          ) : (
            <>
              <ActivityIndicator color={nightMode ? Night.accent : Colors.primary} size="large" />
              <Text style={[styles.words, ink]}>{`Opening page ${printedPage}…`}</Text>
            </>
          )}
        </View>
      )}
    </Reanimated.View>
  );
});

const styles = StyleSheet.create({
  picture: { flex: 1 },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 28 },
  title: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 25, textAlign: 'center' },
  words: { fontSize: 15.5, lineHeight: 22, textAlign: 'center' },
});
