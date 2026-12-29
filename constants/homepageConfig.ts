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

export type SkyName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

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
  /** Tint behind the white text [top of screen, behind the times]. Keeps it readable. */
  shade: readonly [string, string];
  /** Colour seen when the page is pulled down past its top edge. */
  above: string;
};

export type ReminderFrequency = 'weekly' | 'fridays' | 'monthly';

export const HOMEPAGE = {
  /** The emerald base never changes with the prayer time. */
  colours: {
    emerald: '#17413a', // timetable, donation area, bands, active menu item
    emeraldDeep: '#0f2f29', // Jummah to Jannah section
    jumuahGreen: '#0a3a2b', // Friday pop-up
    gold: '#e6c67f', // donation buttons
    goldLight: '#f3dba0', // headings on dark green
    goldText: '#15291f', // text on gold
    champagne: '#dccb9f', // tomorrow's "+24h" times
    panelBorder: '#dcb868c0', // fine line around the donation panel
    panel: '#1d5045', // donation panel, which darkens slightly towards its foot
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
      cardLine: '#b7b6a3',
      cardSelected: '#e3efe7',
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
      cardSelected: '#214639',
    },
  },

  /** One set of pictures per prayer. All fifteen share the same framing, so only the light changes. */
  skies: {
    fajr: {
      sky: require('@/assets/images/home/sky-fajr.webp'),
      masjid: require('@/assets/images/home/masjid-fajr.webp'),
      light: require('@/assets/images/home/light-fajr.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      shade: ['#0c123855', '#2a1f5599'],
      above: '#0f1a44',
    },
    dhuhr: {
      sky: require('@/assets/images/home/sky-dhuhr.webp'),
      masjid: require('@/assets/images/home/masjid-dhuhr.webp'),
      light: null,
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      shade: ['#0b3f7877', '#0b3f78cc'],
      above: '#125093',
    },
    asr: {
      sky: require('@/assets/images/home/sky-asr.webp'),
      masjid: require('@/assets/images/home/masjid-asr.webp'),
      light: require('@/assets/images/home/light-asr.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      shade: ['#12405f77', '#424b58c0'],
      above: '#235a89',
    },
    maghrib: {
      sky: require('@/assets/images/home/sky-maghrib.webp'),
      masjid: require('@/assets/images/home/masjid-maghrib.webp'),
      light: require('@/assets/images/home/light-maghrib.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      shade: ['#2b205655', '#5a1c44b0'],
      above: '#2b2056',
    },
    isha: {
      sky: require('@/assets/images/home/sky-isha.webp'),
      masjid: require('@/assets/images/home/masjid-isha.webp'),
      light: require('@/assets/images/home/light-isha.webp'),
      skyBrightness: 1,
      masjidBrightness: 1,
      lightStrength: 1,
      shade: ['#040a1f33', '#040a1f55'],
      above: '#040a1f',
    },
  } satisfies Record<SkyName, Sky> as Record<SkyName, Sky>,
  /** How long one sky takes to melt into the next, in milliseconds. */
  skyChangeMs: 1800,

  /**
   * The top of the page has a roomy and a compact version. Phones in between
   * get a blend of the two, so the timetable and sponsor stay on the first screen.
   */
  hero: {
    roomy: {
      height: 216, // from the prayer name down to the donation panel
      domeTop: 249, // where the top of the dome sits. Smaller = masjid moves up
      fadeStart: 284, // the picture starts to melt into green here...
      fadeEnd: 356, // ...and is fully green here
      prayerName: 24,
      mainTime: 76,
      row: 37, // height of each timetable line
      currentRow: 40, // height of the highlighted line
    },
    compact: {
      height: 131,
      domeTop: 161,
      fadeStart: 182,
      fadeEnd: 236,
      prayerName: 21,
      mainTime: 55,
      row: 34,
      currentRow: 36,
    },
    /** Extra picture height allowed on very tall phones. */
    extraOnTallPhones: 60,
    imageScale: 1, // 1 = picture fits the screen width, 1.1 = 10% larger
    fadeOpacity: 1, // strength of the green at the end of the fade, 0 to 1
  },

  text: {
    countdown: 20,
    nextLine: 16.5,
    row: 18.5,
    menu: 13,
    /** Fonts, loaded in app/_layout.tsx. */
    regular: 'HankenGrotesk-Medium',
    semi: 'HankenGrotesk-SemiBold',
    bold: 'HankenGrotesk-Bold',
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

  /** The panel under the masjid. */
  donation: {
    title: 'Project Rebuild',
    message: 'Support the rebuild',
    /** Amounts must exist as donation options in Stripe. */
    quickAmounts: [5, 10],
    otherLabel: 'Other',
    monthlyLabel: 'Monthly',
    buttonHeight: 44,
    buttonRadius: 8,
    panelRadius: 14,
    patternOpacity: 0.17, // the geometric lattice behind the title
  },

  /** The donation pop-up. */
  popup: {
    title: 'Help Build Our Masjid',
    message: 'Your Ṣadaqah today could become a source of reward for generations to come.',
    picture: require('@/assets/images/home/project-rebuild.webp') as ImageSourcePropType,
    donateLabel: 'Donate Now',
    dismissLabel: 'Maybe Later',
    /** One-off amounts to show, in this order. Any that Stripe has no price for stay hidden. */
    amounts: [5, 10, 20],
    /** One-off amount picked when the pop-up opens. A monthly gift is never picked for anyone. */
    startingAmount: 10,
    friday: {
      title: 'Jumu’ah Ṣadaqah',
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
    tagline: 'A little every week. A lasting reward.',
    message: 'Set up one monthly gift and it carries on for you. Here is what it comes to each week.',
    amounts: [10, 25, 50],
    buttonLabel: 'Start Monthly Giving',
    picture: require('@/assets/images/home/project-rebuild.webp') as ImageSourcePropType,
  },

  sponsor: {
    name: 'Boothtown Car Parts Ltd',
    label: 'Proudly sponsored by',
    logo: require('@/assets/images/home/sponsor-boothtown.png') as ImageSourcePropType,
    logoWidth: 158,
    /** Width of the logo file divided by its height. Stops it stretching. */
    logoShape: 732 / 111,
    stripHeight: 44,
    /** Add a web address, such as 'https://example.com', to make the logo open it. */
    url: '',
  },

  communityUpdates: { title: 'Community updates', maxItems: 3 },
  reminders: { title: "Today's reminders" },
  wird: { title: 'My Daily Wird', message: 'Quran, Adhkar, Dhikr' },

  lattice: require('@/assets/images/home/facade-lattice.webp') as ImageSourcePropType,
  emblem: require('@/assets/images/home/masjid-emblem.png') as ImageSourcePropType,
} as const;

export type PagePalette = { [K in keyof (typeof HOMEPAGE)['page']['light']]: string };

export function getPagePalette(darkMode: boolean): PagePalette {
  return darkMode ? HOMEPAGE.page.dark : HOMEPAGE.page.light;
}
