import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, TABLE_MAX_SCALE } from '@/components/home/homeText';

/** The frame every picture is drawn in. The masjid files hold only the part from FRAME_TOP down to GROUND. */
const PICTURE_RATIO = 2160 / 1548;
const FRAME_TOP = 0.5;
const DOME_TOP = 0.6;
const ROOF = 0.75;
/** The picture is cut just inside the front wall, so the building stands on the green. */
const GROUND = 0.957;
/** Where the horizon sits in the sky files, which are square. */
const HORIZON = 0.86;
/** The spire and dome rise between the two ends of the row under the progress line. */
const DOME_OVERLAP = 25;
/** How much wider the sky picture is than the screen. */
const SKY_WIDTH = 1.05;

const EXTRAS_HEIGHT = 57;
/** The least sky and masjid to keep under the words, compared with the screen width. */
const LEAST_PICTURE = 0.165;
/** Usable heights the two sets of sizes were drawn for. */
const SMALL_PHONE = 587;
const MOST_PHONES = 713;

export type HomeLayout = {
  headerHeight: number;
  /** Picture height from the very top of the screen, behind the clock. */
  pictureHeight: number;
  title: number;
  mainTime: number;
  row: number;
  currentRow: number;
  tableHeader: number;
  givingHeight: number;
  /** Width of the words and the progress line. */
  wordsWidth: number;
  /** Where the words end, from the very top of the screen. */
  wordsBottom: number;
  /** Space above the words. */
  space: number;
  countdown: number;
  footerText: number;
  /** Height of the row under the thin line. */
  footer: number;
  masjid: { left: number; top: number; width: number; height: number };
  sky: { left: number; top: number; width: number; height: number };
};

/**
 * Works out the top section so that everything from the header to the sponsor
 * fits above the menu. With very large text the sponsor may need a short scroll.
 * `extraRowHeight` is any additional timetable line today
 * (second Jumu'ah, Eid times, tomorrow's Ishraq). Only the picture gives way.
 */
export function getHomeLayout(params: {
  width: number;
  height: number;
  topInset: number;
  extraRowHeight?: number;
  /** The phone's text size setting. 1 is normal. */
  fontScale?: number;
}): HomeLayout {
  const { width, height, topInset, extraRowHeight = 0, fontScale = 1 } = params;
  const { hero, show, sponsor } = HOMEPAGE;
  const t = Math.max(0, Math.min(1, (height - topInset - SMALL_PHONE) / (MOST_PHONES - SMALL_PHONE)));
  const size = ([small, normal]: readonly number[]) => small + (normal - small) * t;

  const wordScale = Math.max(1, Math.min(fontScale, FIXED_AREA_MAX_SCALE));
  const tableScale = Math.max(1, Math.min(fontScale, TABLE_MAX_SCALE));

  const headerHeight = size(hero.header) * wordScale;
  const title = size(hero.title);
  const mainTime = size(hero.mainTime);
  const space = size(hero.space);
  const footer = size(hero.footer) * wordScale;
  const row = size(hero.row) * tableScale;
  const currentRow = size(hero.currentRow) * tableScale;
  const tableHeader = size(hero.tableHeader) * tableScale;
  const givingHeight = size(hero.giving) * tableScale;

  const below = (show.donationButtons ? givingHeight : 0)
    + tableHeader + row * 5 + currentRow + (EXTRAS_HEIGHT + extraRowHeight) * tableScale
    + (show.sponsor ? sponsor.stripHeight : 0);
  const roomy = HOMEPAGE.timetableDesign !== 'classic';
  const words = topInset + headerHeight + space + (title * 1.3 + mainTime) * wordScale + footer;
  const masjidHeight = width * PICTURE_RATIO;
  // The new timetables keep their size, so the whole front of the masjid can always show.
  const pictureHeight = Math.round(roomy ? words - DOME_OVERLAP + masjidHeight * (GROUND - DOME_TOP) : Math.max(
    words + width * LEAST_PICTURE,
    Math.min(height - below, topInset + width * hero.tallestPicture),
  ));

  // Stand the building on the bottom edge. On short screens keep its dome just clear of the
  // time and the countdown, which leave the middle free, and let the lower floor go instead.
  const top = Math.max(pictureHeight - masjidHeight * GROUND, words - DOME_OVERLAP - masjidHeight * DOME_TOP);

  const horizon = top + masjidHeight * ROOF;
  const skySize = Math.max(width * SKY_WIDTH, horizon / HORIZON);

  return {
    headerHeight,
    pictureHeight,
    title,
    mainTime,
    row,
    currentRow,
    tableHeader,
    givingHeight: roomy ? HOMEPAGE.board.giving[HOMEPAGE.topDesign] * tableScale : givingHeight,
    wordsWidth: width - HOMEPAGE.spacing.side * 2,
    wordsBottom: words,
    space,
    countdown: size(hero.countdown),
    footerText: size(hero.footerText),
    footer,
    masjid: { left: 0, top: top + masjidHeight * FRAME_TOP, width, height: masjidHeight * (GROUND - FRAME_TOP) },
    sky: { left: width - skySize, top: horizon - skySize * HORIZON, width: skySize, height: skySize },
  };
}
