/**
 * HOMEPAGE SETTINGS
 * ---------------------------------------------------------------------------
 * Every adjustable part of the homepage lives in this file: colours, pictures,
 * spacing, text sizes, donation wording, the sponsor and which sections show.
 * Change a value here and the homepage follows. No other file needs editing.
 *
 * Sizes are in screen points. A plain-English walk-through is in
 * docs/HOMEPAGE_GUIDE.md.
 *
 * Prayer times are NOT set here. They come from the masjid timetable.
 */
import type { ImageSourcePropType } from 'react-native';

export type SkyName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

type Sky = {
  sky: ImageSourcePropType;
  masjid: ImageSourcePropType;
  /** Lit windows and sunlight. Midday has none. */
  light: ImageSourcePropType | null;
  /** 1 = as painted. 0.8 = darker, 1.2 = lighter. */
  skyBrightness: number;
  masjidBrightness: number;
  /** 0 = lights off, 1 = as painted. */
  lightStrength: number;
  /** Colour seen when the page is pulled down past its top edge. */
  above: string;
  /** Darkens the sky behind the words, so they read clearly. 0 = not at all. */
  shade: number;
};

export type ReminderFrequency = 'weekly' | 'fridays' | 'monthly';

/** 'ivory' = Concept AC. 'classic' = the earlier all-green timetable. */
export type TimetableDesign = 'classic' | 'ivory';

/**
 * Jummah and donations under the masjid.
 * 'mixed' = Jummah written on the foot of the picture, and donations in one bar.
 * 'picture' = Jummah written on the foot of the picture. 'centred' = Jummah on its own line, large and centred.
 * 'compact' = donations in one bar, and Jummah with the prayer times.
 */
export type TopDesign = 'mixed' | 'picture' | 'centred' | 'compact';

export const HOMEPAGE = {
  timetableDesign: 'ivory' as TimetableDesign,
  topDesign: 'mixed' as TopDesign,

  /** The emerald base never changes with the prayer time. */
  colours: {
    emerald: '#17413a', // timetable, active menu item, chosen amounts
    jumuahGreen: '#12352f', // Friday pop-up
    gold: '#e6c67f', // the main donate buttons
    goldDeep: '#a57c28', // gold line icons on ivory
    goldLight: '#f3dba0', // donation amounts and notices on dark green
    goldText: '#15291f', // text on gold
    ivory: '#f6f1e3', // band behind the current prayer
    champagne: '#cfc39c', // small headings on green
    tomorrow: '#e8deba', // "+24h" times
    giving: '#12352f', // donation areas, one shade deeper than the timetable
  },

  /** Light and dark versions of the sections below the timetable. */
  page: {
    light: {
      background: '#f5f3ec',
      text: '#17241e',
      softText: '#58645c',
      line: '#dcd8ca',
      accent: '#17413a',
      menu: '#ffffff',
      menuText: '#4d5a52',
      sheet: '#fbf8ef',
      sheetControl: '#e9e4d3',
      card: '#ffffff',
      cardLine: '#c9c6b4',
      band: '#ebe7d9', // My Daily Wird and the hadith
      pinned: '#85601a',
    },
    dark: {
      background: '#0d1613',
      text: '#eef4f0',
      softText: '#a9b9b0',
      line: '#26352e',
      accent: '#9ad3bb',
      menu: '#101c18',
      menuText: '#a9b9b0',
      sheet: '#12201b',
      sheetControl: '#0b1512',
      card: '#1a2b25',
      cardLine: '#3c5148',
      band: '#14211c',
      pinned: '#e6c67f',
    },
  },

  /** One set of pictures per time of day. All share the same framing, so only the light changes. */
  skies: {
    fajr: {
      sky: require('@/assets/images/home/sky-fajr.webp'),
      masjid: require('@/assets/images/home/masjid-fajr.webp'),
      light: require('@/assets/images/home/light-fajr.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      above: '#36466a',
      shade: 0.12,
    },
    sunrise: {
      sky: require('@/assets/images/home/sky-sunrise.webp'),
      masjid: require('@/assets/images/home/masjid-sunrise.webp'),
      light: require('@/assets/images/home/light-sunrise.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      above: '#636f81',
      shade: 0.3,
    },
    dhuhr: {
      sky: require('@/assets/images/home/sky-dhuhr.webp'),
      masjid: require('@/assets/images/home/masjid-dhuhr.webp'),
      light: null,
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      above: '#2c4264',
      shade: 0.2,
    },
    asr: {
      sky: require('@/assets/images/home/sky-asr.webp'),
      masjid: require('@/assets/images/home/masjid-asr.webp'),
      light: null,
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      above: '#566c80',
      shade: 0.28,
    },
    maghrib: {
      sky: require('@/assets/images/home/sky-maghrib.webp'),
      masjid: require('@/assets/images/home/masjid-maghrib.webp'),
      light: require('@/assets/images/home/light-maghrib.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      above: '#5f5563',
      shade: 0.26,
    },
    isha: {
      sky: require('@/assets/images/home/sky-isha.webp'),
      masjid: require('@/assets/images/home/masjid-isha.webp'),
      light: require('@/assets/images/home/light-isha.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      above: '#090f1f',
      shade: 0,
    },
  } satisfies Record<SkyName, Sky> as Record<SkyName, Sky>,
  /** How long one sky takes to melt into the next, in milliseconds. */
  skyChangeMs: 1800,

  /**
   * Sizes at the top of the page: [small phones, most phones]. Phones in between
   * get a blend. The picture of the masjid takes whatever height is left, so the
   * timetable and sponsor always stay on the first screen.
   */
  hero: {
    header: [50, 56], // masjid name and date
    space: [6, 12], // between the masjid name and the words under it
    title: [22, 24], // "Asr Jamaat"
    mainTime: [54, 60],
    countdown: [21, 23], // "In 9m 37s"
    footerText: [14.5, 15.5],
    footer: [40, 42], // the progress line and the row under it
    row: [37, 39], // each line of the timetable
    currentRow: [38, 42], // the current prayer
    tableHeader: [24, 30],
    giving: [78, 90], // donation area
    /** Tallest the picture may grow on large phones, compared with the screen width. */
    tallestPicture: 1.05,
  },

  /** The 'ivory' timetable. It keeps its size and lets the page scroll. */
  board: {
    giving: { mixed: 96, picture: 110, centred: 114, compact: 96 }, // donation area
    row: 53,
    heading: 40,
    ivory: '#f8f4e8',
    ink: '#13301f', // names and times on ivory
    softInk: '#4a5f54', // Sunrise, and a time that has gone
    line: '#17413a26',
    tomorrow: '#1f6a50', // "+24h" on ivory
    current: '#1f6852', // band behind the current prayer
    next: '#f3e7c4', // band behind the next prayer
    accent: '#e0b95e', // gold edge and "Current"
    headings: '#e6d6a4',
    tile: '#ffffff12',
  },

  text: {
    countdown: 16,
    row: 17.5,
    prayerName: 18,
    tomorrow: 13.5,
    menu: 12.5,
    /** Fonts, loaded in app/_layout.tsx. */
    /** Times, dates, buttons and reading text, from lightest to heaviest. */
    regular: 'Inter-Regular',
    medium: 'Inter-Medium',
    bold: 'Inter-SemiBold',
    strong: 'Inter-Bold',
    /** Names and headings. */
    serif: 'SourceSerif4-Medium',
    serifBold: 'SourceSerif4-SemiBold',
    arabic: 'IndopakNastaleeq',
    urdu: 'UrduNastaliq',
  },

  spacing: { side: 20 },

  /** Switch any section on or off. */
  show: {
    donationButtons: true,
    sponsor: true,
    quickLinks: true,
    communityUpdates: true,
    wird: true,
    regularGiving: true,
    reminders: true,
  },

  /** The donation area under the masjid. */
  donation: {
    title: 'Project Rebuild',
    lead: 'Donate to',
    /** Amounts must exist as donation options in Stripe. */
    quickAmounts: [5, 10],
    otherLabel: 'Other',
    monthlyLabel: 'Monthly',
    /** One-off amounts: 'quiet' = gold lettering on the green, 'gold' = solid gold. Monthly is always solid gold. */
    controlStyle: 'quiet' as 'quiet' | 'gold',
    controlHeight: 44,
  },

  /** The donation pop-up. */
  popup: {
    title: 'Help build our masjid',
    message: 'Your Ṣadaqah today could become a source of reward for generations to come.',
    picture: require('@/assets/images/home/project-rebuild.webp') as ImageSourcePropType,
    donateLabel: 'Donate now',
    dismissLabel: 'Maybe later',
    /** One-off amounts to show, in this order. Any that Stripe has no price for stay hidden. */
    amounts: [5, 10, 20],
    /** One-off amount picked when the pop-up opens. A monthly gift is never picked for anyone. */
    startingAmount: 10,
    friday: {
      title: 'Jummah Ṣadaqah',
      message: 'Make giving part of your Friday routine and help build our masjid for generations to come.',
      picture: require('@/assets/images/home/jumuah.webp') as ImageSourcePropType,
    },
    thanks: {
      title: 'JazakAllahu Khayran',
      message: 'Your donation was completed successfully.',
    },
  },

  /** When the pop-up may open by itself. People can change or stop it in Settings. */
  popupTiming: {
    enabled: true,
    defaultFrequency: 'weekly' as ReminderFrequency,
    /** Never this many minutes before a jamaat... */
    quietMinutesBeforeJamaat: 15,
    /** ...or this many minutes after it starts. */
    quietMinutesAfterJamaat: 15,
    /** No pop-ups for this many days after a confirmed donation. */
    quietDaysAfterDonation: 30,
    /** How long the homepage is visible first, in milliseconds. */
    delayMs: 1500,
  },

  regularGiving: {
    title: 'Jummah to Jannah',
    message: 'Help build our new masjid and leave behind a lasting Sadaqah Jariyah.',
    choose: 'Choose your monthly gift',
    /** Stripe cannot take a custom monthly amount, so this opens the one-off choice. */
    otherLabel: 'Give another amount once',
    buttonLabel: 'Start monthly giving',
    picture: require('@/assets/images/home/project-rebuild.webp') as ImageSourcePropType,
  },

  sponsor: {
    name: 'Boothtown Car Parts Ltd',
    label: 'Proudly sponsored by',
    logo: require('@/assets/images/home/sponsor-boothtown-clear.png') as ImageSourcePropType,
    logoWidth: 146,
    /** Width of the logo file divided by its height. Stops it stretching. */
    logoShape: 732 / 111,
    stripHeight: 40,
    /** Add a web address, such as 'https://example.com', to make the logo open it. */
    url: '',
  },

  communityUpdates: { title: 'Community updates', maxItems: 3, previewLength: 108 },
  reminders: { title: "Today's reminders", previewLength: 230 },
  wird: { title: 'My Daily Wird', message: 'Quran, Adhkar, Dhikr' },

  emblem: require('@/assets/images/home/masjid-emblem.png') as ImageSourcePropType,
} as const;

export type PagePalette = { [K in keyof (typeof HOMEPAGE)['page']['light']]: string };

export function getPagePalette(darkMode: boolean): PagePalette {
  return darkMode ? HOMEPAGE.page.dark : HOMEPAGE.page.light;
}
