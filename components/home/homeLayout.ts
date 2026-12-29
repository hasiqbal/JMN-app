import { HOMEPAGE } from '@/constants/homepageConfig';

/** The picture files are 1290 x 1800 and the dome starts 62.3% of the way down. */
export const PICTURE_RATIO = 1800 / 1290;
const DOME_FRACTION = 0.6232;

/** The approved designs were drawn with these status bar heights. */
const ROOMY_INSET = 47;
const COMPACT_INSET = 20;

/** Heights that do not change between the roomy and compact versions. */
const HEADER = { roomy: 50, compact: 46 };
const HERO_PADDING = { roomy: 2, compact: 0 };
const GIVING = { roomy: 104, compact: 94 };
const TABLE_CHROME = { roomy: 60, compact: 51 };
const BOTTOM_GAP = 5;

export type HomeLayout = {
  oneLineStatus: boolean;
  headerHeight: number;
  heroHeight: number;
  heroPaddingTop: number;
  givingPadding: number;
  givingGap: number;
  prayerName: number;
  mainTime: number;
  row: number;
  currentRow: number;
  tableHeader: number;
  extrasPadding: number;
  shadeEnd: number;
  fadeStart: number;
  fadeEnd: number;
  image: { left: number; top: number; width: number; height: number };
};

const mix = (compact: number, roomy: number, t: number) => compact + (roomy - compact) * t;

function firstScreenHeight(size: 'roomy' | 'compact'): number {
  const h = HOMEPAGE.hero[size];
  return HEADER[size] + h.height
    + (HOMEPAGE.show.donationButtons ? GIVING[size] : 0)
    + TABLE_CHROME[size] + h.row * 5 + h.currentRow
    + (HOMEPAGE.show.sponsor ? HOMEPAGE.sponsor.stripHeight : 0) + BOTTOM_GAP;
}

/**
 * Works out the top section so that everything from the header to the sponsor
 * fits above the menu: `extraRowHeight` is any additional timetable line today
 * (second Jumu'ah, Eid times).
 */
export function getHomeLayout(params: {
  width: number;
  height: number;
  topInset: number;
  extraRowHeight?: number;
}): HomeLayout {
  const { width, height, topInset, extraRowHeight = 0 } = params;
  const available = height - topInset - extraRowHeight;
  const roomyTotal = firstScreenHeight('roomy');
  const compactTotal = firstScreenHeight('compact');
  const t = Math.max(0, Math.min(1, (available - compactTotal) / (roomyTotal - compactTotal)));
  const { roomy, compact, extraOnTallPhones, imageScale } = HOMEPAGE.hero;

  const insetShift = topInset - mix(COMPACT_INSET, ROOMY_INSET, t);
  const imageWidth = width * imageScale;
  const imageHeight = imageWidth * PICTURE_RATIO;
  const domeTop = mix(compact.domeTop, roomy.domeTop, t) + insetShift;
  // Never let the top edge of the picture come into view.
  const imageTop = Math.min(0, domeTop - imageHeight * DOME_FRACTION);

  const spare = Math.max(0, available - roomyTotal);
  const pictureBottom = imageTop + imageHeight - 4;
  const baseFadeEnd = mix(compact.fadeEnd, roomy.fadeEnd, t) + insetShift;
  const grow = Math.min(spare, extraOnTallPhones, Math.max(0, pictureBottom - baseFadeEnd));

  return {
    oneLineStatus: t < 0.86,
    headerHeight: mix(HEADER.compact, HEADER.roomy, t),
    heroHeight: mix(compact.height, roomy.height, t) + grow,
    heroPaddingTop: mix(HERO_PADDING.compact, HERO_PADDING.roomy, t),
    givingPadding: mix(7, 10, t),
    givingGap: mix(3, 7, t),
    prayerName: mix(compact.prayerName, roomy.prayerName, t),
    mainTime: mix(compact.mainTime, roomy.mainTime, t),
    row: mix(compact.row, roomy.row, t),
    currentRow: mix(compact.currentRow, roomy.currentRow, t),
    tableHeader: mix(24, 28, t),
    extrasPadding: mix(4, 6, t),
    shadeEnd: domeTop + mix(28, 29, t),
    fadeStart: mix(compact.fadeStart, roomy.fadeStart, t) + insetShift + grow,
    fadeEnd: baseFadeEnd + grow,
    image: { left: (width - imageWidth) / 2, top: imageTop, width: imageWidth, height: imageHeight },
  };
}
