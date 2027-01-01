# Homepage guide

Almost everything on the homepage is set in one file: **`constants/homepageConfig.ts`**.
Change a value, save, and check the app before releasing.

## Common changes

| To change | Edit |
| --- | --- |
| Emerald, gold and other colours | `colours` |
| Light and dark page colours | `page.light`, `page.dark` |
| The design of the Jummah and donation area | `topDesign`: `'mixed'` (Jummah written on the picture, one donation bar), `'picture'` (the same with separate rounded buttons), `'centred'` (large and centred) or `'compact'` (one donation bar, Jummah above the prayer times) |
| A sky, or how bright or warm it is | `skies.<name>` (`skyBrightness`, `masjidBrightness`, `lightStrength`, and `shade` for how dark it is behind the words) |
| How slowly the sky changes | `skyChangeMs` |
| Text and row sizes at the top | `hero`, as [small phones, most phones]. The masjid picture takes the height that is left |
| Typefaces | `text.serif` (names and headings), `text.regular` and `text.bold` (times and everything else) |
| Hide a section | `show.<section>: false` |
| Sponsor name, logo, size or link | `sponsor` (an empty `url` means it cannot be tapped) |
| Amounts beside Project Rebuild | `donation.quickAmounts` |
| Look of the one-off amounts | `donation.controlStyle`: `'quiet'` (gold lettering) or `'gold'` (solid gold). Monthly is always solid gold |
| Pop-up wording and pictures | `popup`, `popup.friday`, `popup.thanks` |
| When the pop-up appears | `popupTiming` (`enabled: false` turns it off for everyone) |
| Monthly giving wording | `regularGiving`. Every monthly amount in Stripe is shown |
| Length of announcement and reminder previews | `communityUpdates.previewLength`, `reminders.previewLength` |
| "+24h" colour and size | `colours.tomorrow`, `text.tomorrow` |
| Quick access shortcuts | `LINKS` in `components/home/QuickLinks.tsx` |

Prayer times are never set here. They come from the masjid timetable in the
database, with `services/timetableData.ts` as the offline copy.

## Donation amounts

The app can only offer amounts that exist as an active row in the
`donation_options` table with a Stripe price. An amount in the config without one is
simply not shown. The pop-up is ready for £20: add the Stripe price and the row,
and it appears without an app update.

Weekly payments and custom monthly amounts are not offered because the payment server only creates one-off
payments and fixed monthly ones.

## Pictures

- `assets/images/home/`, WebP. Skies are 1440 x 1440. Masjid and light layers are 1548 wide and
  hold only the part of the picture with the building in it.
- There are six sets: Fajr, Sunrise, Dhuhr, Asr, Maghrib and Isha. The sunrise picture shows for an hour.
- All sets share the same framing. A replacement must keep the masjid in the same
  place, or it will appear to jump when the sky changes.
- The building is the architect's drawing in `assets/images/masjid/`, relit for each time of day.
- The skies are photographs from polyhaven.com, free for any use (CC0).
- `scripts/homepage-artwork/build_header.py` makes every file. Its tables at the top set the
  photograph, direction, brightness and colour for each time of day.
- Sponsor logo: transparent PNG. Set `sponsor.logoShape` to its width divided by height.

## Where things are

| Part | File |
| --- | --- |
| Page order | `app/(tabs)/index.tsx` |
| Sections | `components/home/` |
| Fitting the top section to a phone | `components/home/homeLayout.ts` |
| What the top says, its countdown and its progress | `services/homePrayerView.ts` |
| Live countdown and progress line | `components/home/CountdownTicker.tsx`, `components/home/ProgressLine.tsx`, `hooks/useEverySecond.ts` |
| Jummah or Eid line | `components/home/JummahStrip.tsx` |
| Pattern from the masjid metalwork | `components/home/Lattice.tsx` |
| Rules for the donation pop-up | `services/donationReminderRules.ts` |
| Prayer timetable and its sheet | `components/home/TimetableBoard.tsx`, `components/home/PrayerSheet.tsx` |
| Reminders turned off for one prayer | `services/prayerReminderChoices.ts` |
| Payment journey | `hooks/useDonationFlow.ts`, `components/home/DonationCheckout.tsx` |
| Return from Stripe | `app/+native-intent.ts` |

## The rest of the app

Every other screen takes its colours, lettering and controls from the same place, so a change here shows everywhere.

| What | Where |
| --- | --- |
| Colours (day and night), fonts, corners, spacing, touch size | `constants/theme.ts`, which follows `constants/homepageConfig.ts` |
| Ordinary text and text boxes | `components/ui/Text.tsx`. Use these, not React Native's. They also draw ﷺ clearly |
| Title bar and its buttons | `components/ui/ScreenHeader.tsx` |
| Side-by-side choices and chips | `components/ui/Choice.tsx` |
| On and off switch | `components/ui/Switch.tsx` |
| Picture behind words | `components/ui/Photo.tsx` |
| Calendar page | `components/prayer/MonthlyCalendarSection.tsx`, `components/prayer/CalendarDay.tsx` |
| Coming Jamaat change, shown when a prayer is tapped | `services/jamaatChanges.ts` |
| Quran pages: turning, centring, Surah names | `components/quran/MushafPage.tsx`, `constants/mushafPageShift.ts`, `constants/surahPages.ts` |
| Full verse or hadith | `SacredReadingSheet` in `components/prayer/SacredContentModule.tsx` |

Arabic and Urdu need taller lines than English or their marks are cut off: about twice the letter size for the Indo-Pak font, and 2.1 to 2.2 times for Urdu Nastaliq.

## Text on Android

Android can measure these fonts slightly narrower than it draws them, and then cuts off the
last letters. A browser does not show this. Give every `Text` its width from the layout
(`flex: 1`, a set width, or a full-width parent), never from its own words.

## Checking a change

```bash
pnpm test:homepage
```

```bash
pnpm typecheck
```

```bash
pnpm web
```

Payment does not open in a browser preview. Test it on a phone build with Stripe in
test mode.
