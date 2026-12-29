import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import type { AnnouncementRow } from '@/services/contentService';

type Props = {
  items: AnnouncementRow[];
  loading: boolean;
  palette: PagePalette;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
};

const time = (row: AnnouncementRow) => Date.parse(row.published_at || '') || 0;

/** The newest announcements, pinned ones first. Hidden when there are none. */
export const CommunityUpdates = React.memo(function CommunityUpdates({ items, loading, palette, onOpen, onSeeAll }: Props) {
  const { title, maxItems } = HOMEPAGE.communityUpdates;
  const shown = React.useMemo(() => [...items]
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || time(b) - time(a) || a.title.localeCompare(b.title))
    .slice(0, maxItems), [items, maxItems]);

  if (!loading && shown.length === 0) return null;

  return (
    <View style={[styles.section, { borderTopColor: palette.line }]}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.title, { color: palette.text }]}>{title}</Text>
        <Pressable
          accessibilityLabel="See all community updates"
          accessibilityRole="button"
          hitSlop={10}
          onPress={onSeeAll}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.seeAll, { color: palette.accent }]}>See all</Text>
        </Pressable>
      </View>

      {shown.length === 0 ? (
        <View accessibilityLabel="Loading updates" style={styles.loading}>
          {[0.45, 0.85, 0.6].map((width) => (
            <View key={width} style={[styles.bar, { width: `${width * 100}%`, backgroundColor: palette.line }]} />
          ))}
        </View>
      ) : shown.map((item, index) => {
        const category = (item.category || 'Notice').trim();
        const label = item.pinned && /^(general|news)$/i.test(category) ? 'Important' : category;
        const date = new Date(item.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        return (
          <Pressable
            key={item.id}
            accessibilityHint="Opens the full announcement"
            accessibilityLabel={`${label}. ${item.title}. ${date}.${item.pinned ? ' Pinned.' : ''}`}
            accessibilityRole="button"
            onPress={() => onOpen(item.id)}
            style={({ pressed }) => [
              styles.item,
              index > 0 && { borderTopWidth: 1, borderTopColor: palette.line },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.words}>
              <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.meta, { color: palette.softText }]}>
                <Text style={[font.bold, { color: palette.accent }]}>{label}</Text>{`   ${date}`}
              </Text>
              <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} numberOfLines={2} style={[styles.name, { color: palette.text }]}>{item.title}</Text>
              {item.body ? (
                <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} numberOfLines={1} style={[styles.excerpt, { color: palette.softText }]}>{item.body}</Text>
              ) : null}
            </View>
            <ChevronRight color={palette.softText} size={20} strokeWidth={1.8} />
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  section: { marginHorizontal: HOMEPAGE.spacing.side, borderTopWidth: 1, paddingTop: 20, paddingBottom: 14 },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 },
  title: { ...font.bold, fontSize: 23, lineHeight: 29, letterSpacing: -0.3 },
  seeAll: { ...font.bold, fontSize: 16 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  words: { flex: 1 },
  meta: { ...font.regular, fontSize: 14, lineHeight: 19 },
  name: { ...font.semi, fontSize: 18, lineHeight: 24, marginTop: 2 },
  excerpt: { ...font.regular, fontSize: 15.5, lineHeight: 21, marginTop: 2 },
  loading: { gap: 12, paddingVertical: 16 },
  bar: { height: 14, borderRadius: 4 },
  pressed: { opacity: 0.6 },
});
