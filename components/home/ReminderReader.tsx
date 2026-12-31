import React, { useCallback } from 'react';
import { useRouter, type Href } from 'expo-router';
import type { DailyReminder } from '@/components/home/DailyReminders';
import { shorten } from '@/components/home/homeText';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { SacredReadingSheet } from '@/components/prayer/SacredContentModule';
import { translateTextToUrdu } from '@/services/contentService';
import type { DailyQuranResult } from '@/services/quranReminderService';
import type { DailySunnahResult } from '@/services/sunnahReminderService';

const VERSE = { title: 'Daily Quran Reminder', titleUrdu: 'روزانہ قرآنی یاددہانی' };
const HADITH = { title: 'Daily Sunnah Reminder', titleUrdu: 'روزانہ سنت یاددہانی' };

const toUrduDigits = (value: number | string) => String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)] ?? digit);

function describeHadith(hadith: DailySunnahResult) {
  const path = hadith.sourceUrl ? hadith.sourceUrl.replace(/^https?:\/\/[^/]+/i, '').split('/').filter(Boolean) : [];
  const fromUrl = (index: number) => {
    const value = path.length >= 3 ? Number(path[index]) : NaN;
    return Number.isInteger(value) ? value : null;
  };
  const chapter = hadith.chapterNumber ?? fromUrl(1);
  const number = hadith.hadithNumber ?? fromUrl(2) ?? hadith.idInBook ?? null;
  const book = hadith.bookTitle ?? '';
  const bookUrdu = book.includes('Riyad') ? 'ریاض الصالحین'
    : book.includes('Adab') ? 'الادب المفرد'
      : book.includes('Shama') ? 'الشمائل المحمدیہ' : book;

  const narrator = hadith.narrator?.trim() ?? '';
  const text = hadith.text?.trim() ?? '';
  // The reader shows the narrator on a separate line, so do not repeat it in the text.
  const body = narrator && text.toLowerCase().startsWith(narrator.toLowerCase())
    ? text.slice(narrator.length).replace(/^\s*[:,-]?\s*/, '').trimStart()
    : text;

  return {
    source: hadith.sourceLabel ?? `${book}${chapter ? ` - Chapter ${chapter}` : ''}${number ? ` - Hadith ${number}` : ''}`,
    sourceUrdu: `${bookUrdu}${chapter ? ` - باب ${toUrduDigits(chapter)}` : ''}${number ? ` - حدیث ${toUrduDigits(number)}` : ''}`,
    titleUrdu: `${HADITH.titleUrdu}${bookUrdu ? ` - ${bookUrdu}` : ''}`,
    narrator,
    text: body || text,
  };
}

/** On some days the reminder also holds the verses around it, each under its number. Keep the main one. */
function getMainArabic(verse: DailyQuranResult): string {
  const arabic = verse.arabic ?? '';
  if ((verse.contextVerseKeys?.length ?? 0) < 2) return arabic;
  const block = arabic.split('\n\n').find((part) => part.startsWith(`${verse.verseKey}\n`));
  return block ? block.slice(verse.verseKey.length + 1).trim() : '';
}

/** The short versions listed on the homepage. */
export function getReminderItems(verse: DailyQuranResult | null, hadith: DailySunnahResult | null): DailyReminder[] {
  const limit = HOMEPAGE.reminders.previewLength;
  const items: DailyReminder[] = [];
  if (verse) {
    items.push({ key: 'verse', arabic: getMainArabic(verse), text: shorten(verse.englishTranslation || verse.preview, limit), readLabel: 'Read the full verse', label: VERSE.title, labelUrdu: VERSE.titleUrdu, source: verse.ref });
  }
  if (hadith) {
    const { narrator, source, text } = describeHadith(hadith);
    items.push({
      key: 'hadith', arabic: hadith.arabic?.trim() ?? '', narrator, text: shorten(text || hadith.preview, limit),
      readLabel: 'Read the full hadith', label: HADITH.title, labelUrdu: HADITH.titleUrdu, source,
    });
  }
  return items;
}

type Props = {
  open: DailyReminder['key'] | null;
  verse: DailyQuranResult | null;
  hadith: DailySunnahResult | null;
  nightMode: boolean;
  onClose: () => void;
};

/** The full reminder, with Urdu, tafsir and links to the Quran and Duas pages. */
export function ReminderReader({ open, verse, hadith, nightMode, onClose }: Props) {
  const router = useRouter();
  const isHadith = open === 'hadith';
  const details = hadith ? describeHadith(hadith) : null;
  const text = !open ? '' : isHadith ? details?.text ?? '' : verse?.text ?? verse?.englishTranslation ?? '';

  const requestUrdu = useCallback(async () => (text.trim() ? translateTextToUrdu(text.trim()) : ''), [text]);

  const openTafsir = useCallback(async (language: 'english' | 'urdu') => {
    const verseKey = (verse?.contextVerseKeys?.[0] ?? verse?.verseKey ?? '').trim();
    if (!verse || !verseKey) {
      router.push('/(tabs)/quran');
      return;
    }

    let page = Number.isFinite(verse.pageNumber) ? Math.max(0, Math.floor(verse.pageNumber) - 1) : 0;
    try {
      const response = await fetch(`https://api.quran.com/api/v4/verses/by_key/${encodeURIComponent(verseKey)}?fields=page_number&language=en`);
      if (response.ok) {
        const found = Number((await response.json())?.verse?.page_number);
        if (Number.isFinite(found) && found >= 1) page = found - 1;
      }
    } catch {
      // Use the page saved with the reminder when the lookup is unavailable.
    }

    onClose();
    router.push({
      pathname: '/quran-reader',
      params: {
        startPage: String(page),
        endPage: String(page),
        contentMode: 'tafsir',
        contentLang: language === 'urdu' ? 'ur' : 'en',
        openContentPanel: '1',
      },
    } as Href);
  }, [onClose, router, verse]);

  return (
    <SacredReadingSheet
      visible={open !== null}
      title={open ? (isHadith ? HADITH.title : VERSE.title) : ''}
      titleUrdu={isHadith ? details?.titleUrdu ?? '' : ''}
      narratorText={isHadith ? details?.narrator ?? '' : ''}
      fullText={text}
      reference={!open ? '' : isHadith ? details?.source ?? '' : verse?.ref ?? ''}
      referenceUrdu={isHadith ? details?.sourceUrdu ?? '' : ''}
      secondaryText={!open ? '' : isHadith ? hadith?.arabic ?? '' : verse?.arabic ?? ''}
      showUrduToggle={open !== null}
      onRequestUrduText={open ? requestUrdu : undefined}
      footerActionLabel={isHadith ? 'Open full Hadith' : undefined}
      onFooterAction={open ? () => {
        onClose();
        router.push(isHadith ? '/(tabs)/duas' : '/(tabs)/quran');
      } : undefined}
      secondaryFooterActionLabel={open === 'verse' ? 'Tafsir' : undefined}
      onSecondaryFooterAction={open === 'verse' ? openTafsir : undefined}
      onClose={onClose}
      nightMode={nightMode}
    />
  );
}
