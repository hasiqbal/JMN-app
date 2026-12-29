import { HOMEPAGE } from '@/constants/homepageConfig';

/** The picture files are 1290 x 1800. The roof meets the sky 70% of the way down. */
const PICTURE_RATIO = 1800 / 1290;
const DOME_TOP = 0.6;
const ROOF = 0.7;
/** The picture is cut just inside the front wall, so the building stands on the green. */
const GROUND = 0.957;
/** Where the horizon glow sits in the sky files. */
const HORIZON = 0.72;

const EXTRAS_HEIGHT = 40;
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
  masjid: { left: number; top: number; width: number; height: number };
  sky: { left: number; top: number; width: number; height: number };
};

/**
 * Works out the top section so that everything from the header to the sponsor
 * fits above the menu. `extraRowHeight` is any additional timetable line today
 * (second Jumu'ah, Eid times, tomorrow's Ishraq). Only the picture gives way.
 */
export function getHomeLayout(params: {
  width: number;
  height: number;
  topInset: number;
  extraRowHeight?: number;
}): HomeLayout {
  const { width, height, topInset, extraRowHeight = 0 } = params;
  const { hero, show, sponsor } = HOMEPAGE;
  const t = Math.max(0, Math.min(1, (height - topInset - SMALL_PHONE) / (MOST_PHONES - SMALL_PHONE)));
  const size = ([small, normal]: readonly number[]) => small + (normal - small) * t;

  const headerHeight = size(hero.header);
  const title = size(hero.title);
  const mainTime = size(hero.mainTime);
  const row = size(hero.row);
  const currentRow = size(hero.currentRow);
  const tableHeader = size(hero.tableHeader);
  const givingHeight = size(hero.giving);

  const below = (show.donationButtons ? givingHeight : 0)
    + tableHeader + row * 5 + currentRow + EXTRAS_HEIGHT + extraRowHeight
    + (show.sponsor ? sponsor.stripHeight : 0);
  const words = topInset + headerHeight + title * 1.2 + mainTime;
  const pictureHeight = Math.round(Math.max(
    words + width * 0.16,
    Math.min(height - below, topInset + width * hero.tallestPicture),
  ));

  const masjidHeight = width * PICTURE_RATIO;
  // Stand the building on the bottom edge. On short screens keep its dome clear of the
  // words and let the lower floor go instead.
  const top = Math.max(pictureHeight - masjidHeight * GROUND, words - 6 - masjidHeight * DOME_TOP);

  return {
    headerHeight,
    pictureHeight,
    title,
    mainTime,
    row,
    currentRow,
    tableHeader,
    givingHeight,
    masjid: { left: 0, top, width, height: masjidHeight },
    sky: { left: 0, top: 0, width, height: (top + masjidHeight * ROOF) / HORIZON },
  };
}
