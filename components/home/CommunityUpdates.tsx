import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import Pin from 'lucide-react-native/dist/esm/icons/pin';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE, shorten } from '@/components/home/homeText';
import type { AnnouncementRow } from '@/services/contentService';

type Props = {
  items: AnnouncementRow[];
  loading: boolean;
  palette: PagePalette;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
};

/** One spelling on the homepage, however it was typed in the admin. */
const tidyJummah = (value: string) => value.replace(/\bjum(?:u['’‘`]?ah|m?u?ah|m?a)\b/gi, 'Jummah');

/** Notices are often pasted from WhatsApp, which marks bold and italics with * and _. */
const plainText = (value: string) => value.replace(/(^|[\s(])[*_~]+(?=\S)|(?<=\S)[*_~]+(?=[\s).,:;!?]|$)/g, '$1');

const time = (row: AnnouncementRow) => Date.parse(row.published_at || '') || 0;

/** The newest announcements, pinned ones first. Hidden when there are none. */
export const CommunityUpdates = React.memo(function CommunityUpdates({ items, loading, palette, onOpen, onSeeAll }: Props) {
  const { title: heading, maxItems, previewLength } = HOMEPAGE.communityUpdates;
  const shown = React.useMemo(() => [...items]
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || time(b) - time(a) || a.title.localeCompare(b.title))
    .slice(0, maxItems), [items, maxItems]);

  if (!loading && shown.length === 0) return null;

  return (
    <View style={[styles.section, { borderTopColor: palette.line }]}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.title, { color: palette.text }]}>{heading}</Text>
        <Pressable
          accessibilityLabel="See all community updates"
          accessibilityRole="button"
          hitSlop={10}
          onPress={onSeeAll}
          style={({ pressed }) => [styles.seeAllArea, pressed && styles.pressed]}
        >
          <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.seeAll, { color: palette.accent }]}>See all</Text>
          <ChevronRight color={palette.accent} size={18} strokeWidth={1.8} />
        </Pressable>
      </View>

      {shown.length === 0 ? (
        <View accessibilityLabel="Loading updates" style={styles.loading}>
          {[0.45, 0.85, 0.6].map((width) => (
            <View key={width} style={[styles.bar, { width: `${width * 100}%`, backgroundColor: palette.line }]} />
          ))}
        </View>
      ) : shown.map((item, index) => {
        const title = tidyJummah(item.title.trim());
        const category = tidyJummah((item.category || '').trim());
        // No need to say "Jummah" above a notice called "Jummah".
        const label = [item.pinned ? 'Pinned' : '', category.toLowerCase() === title.toLowerCase() ? '' : category].filter(Boolean).join('  ·  ');
        const date = new Date(item.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        return (
          <Pressable
            key={item.id}
            accessibilityHint="Opens the full announcement"
            accessibilityLabel={`${label}. ${title}. ${date}.`}
            accessibilityRole="button"
            onPress={() => onOpen(item.id)}
            style={({ pressed }) => [
              styles.item,
              index > 0 && { borderTopWidth: 1, borderTopColor: palette.line },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.words}>
              {label ? (
                <View style={styles.label}>
                  {item.pinned ? <Pin color={palette.pinned} fill={palette.pinned} size={14} strokeWidth={1.8} /> : null}
                  <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.labelText, { color: item.pinned ? palette.pinned : palette.accent }]}>{label}</Text>
                </View>
              ) : null}
              <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.name, { color: palette.text }]}>{title}</Text>
              {item.body ? (
                <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} numberOfLines={3} style={[styles.excerpt, { color: palette.text }]}>
                  {shorten(tidyJummah(plainText(item.body)), previewLength)}
                </Text>
              ) : null}
              <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.date, { color: palette.softText }]}>{date}</Text>
            </View>
            <ChevronRight color={palette.softText} size={20} strokeWidth={1.8} />
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  section: { marginHorizontal: HOMEPAGE.spacing.side, borderTopWidth: 1, paddingTop: 16, paddingBottom: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  title: { ...font.serif, flex: 1, fontSize: 23.5, lineHeight: 30 },
  seeAllArea: { minHeight: 44, minWidth: 120, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  seeAll: { ...font.bold, flexGrow: 1, textAlign: 'right', fontSize: 15.5, paddingHorizontal: 3 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 },
  labelText: { ...font.bold, flex: 1, fontSize: 14.5, lineHeight: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  words: { flex: 1 },
  date: { ...font.regular, fontSize: 15, lineHeight: 21, marginTop: 6 },
  name: { ...font.bold, fontSize: 17, lineHeight: 25 },
  excerpt: { ...font.regular, fontSize: 16, lineHeight: 24, marginTop: 3 },
  loading: { gap: 12, paddingVertical: 16 },
  bar: { height: 14, borderRadius: 4 },
  pressed: { opacity: 0.6 },
});
