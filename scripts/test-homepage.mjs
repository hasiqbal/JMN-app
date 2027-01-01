// Checks the homepage's prayer and donation pop-up rules. Run: npm run test:homepage
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';
import ts from 'typescript';

const out = mkdtempSync(join(tmpdir(), 'jmn-home-'));
after(() => rmSync(out, { recursive: true, force: true }));
writeFileSync(join(out, 'package.json'), '{"type":"module"}');
for (const name of ['londonTime', 'homePrayerView', 'donationReminderRules']) {
  const source = readFileSync(new URL(`../services/${name}.ts`, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: 'ESNext', target: 'ES2022' } }).outputText;
  writeFileSync(join(out, `${name}.js`), js.replace(/from '\.\/(\w+)'/g, "from './$1.js'"));
}
const { createLondonDateTime, addLondonCalendarDays, getLondonDateParts } = await import(join(out, 'londonTime.js'));
const view = await import(join(out, 'homePrayerView.js'));
const { chooseReminder } = await import(join(out, 'donationReminderRules.js'));

// Made-up times for the tests only.
const TIMES = [['Fajr', '06:13', '07:30'], ['Sunrise', '08:25', '-'], ['Ishraq', '08:45', '-'], ['Zawaal', '11:55', '-'],
  ['Dhuhr', '12:10', '13:00'], ['Asr', '14:08', '14:30'], ['Maghrib', '15:58', '15:58'], ['Isha', '18:06', '19:30']];
const TUE = new Date('2026-12-29T12:00:00Z');
const FRI = new Date('2027-01-01T12:00:00Z');
const day = (date) => TIMES.map(([name, time, iqamah]) => ({ name, time, iqamah, timeDate: createLondonDateTime(date, time) }));
const at = (clock, date = TUE, extra = {}) => view.getHomeMoment({
  prayers: day(date), tomorrow: day(addLondonCalendarDays(date, 1)), yesterday: day(addLondonCalendarDays(date, -1)),
  now: new Date(createLondonDateTime(date, clock.slice(0, 5)).getTime() + Number(clock.slice(6) || 0) * 1000), ...extra,
});
const clock = (date) => {
  if (!date) return '?';
  const { hour, minute } = getLondonDateParts(date);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};
/** sky | title | time | the line runs from-to | the row under it */
const say = (m) => [m.sky, m.title, m.time, `${clock(m.from)}-${clock(m.target)}`, `${m.label} ${m.value}`.trim()].join(' | ');

test('an ordinary day, moment by moment', () => {
  const expected = {
    '00:00': 'isha | Fajr begins | 06:13 | 19:30-06:13 | Jamaat 07:30',
    '06:12:59': 'isha | Fajr begins | 06:13 | 19:30-06:13 | Jamaat 07:30',
    '06:13': 'fajr | Fajr Jamaat | 07:30 | 06:13-07:30 | Sunrise 08:25',
    '07:29:59': 'fajr | Fajr Jamaat | 07:30 | 06:13-07:30 | Sunrise 08:25',
    '07:30': 'fajr | Sunrise | 08:25 | 07:30-08:25 | Ishraq begins 08:45',
    '08:25': 'sunrise | Ishraq begins | 08:45 | 08:25-08:45 | Dhuhr begins 12:10',
    '08:45': 'sunrise | Dhuhr begins | 12:10 | 08:45-12:10 | Jamaat 13:00',
    '11:55': 'dhuhr | Dhuhr begins | 12:10 | 08:45-12:10 | Jamaat 13:00',
    '12:10': 'dhuhr | Dhuhr Jamaat | 13:00 | 12:10-13:00 | Asr begins 14:08',
    '13:00': 'dhuhr | Asr begins | 14:08 | 13:00-14:08 | Jamaat 14:30',
    '14:08': 'asr | Asr Jamaat | 14:30 | 14:08-14:30 | Maghrib begins 15:58',
    '14:30': 'asr | Maghrib begins | 15:58 | 14:30-15:58 | Jamaat 15:58',
    '15:38': 'asr | Maghrib begins | 15:58 | 14:30-15:58 | Makrooh time until Maghrib',
    '15:58': 'maghrib | Isha begins | 18:06 | 15:58-18:06 | Jamaat 19:30',
    '18:06': 'isha | Isha Jamaat | 19:30 | 18:06-19:30 | Fajr begins 06:13',
    '19:30': 'isha | Fajr begins | 06:13 | 19:30-06:13 | Jamaat 07:30',
    '23:59:59': 'isha | Fajr begins | 06:13 | 19:30-06:13 | Jamaat 07:30',
  };
  for (const [time, text] of Object.entries(expected)) assert.equal(say(at(time)), text, time);
});

test('every minute of a day and of a Friday: always the next event, never one that has gone', () => {
  for (const [date, extra] of [[TUE, {}], [FRI, { jumuah: ['12:45', '13:30'] }]]) {
    let last = -1;
    let lastTarget = null;
    for (let i = 0; i < 1440; i += 1) {
      const time = `${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
      const now = createLondonDateTime(date, time);
      const moment = at(time, date, extra);
      assert.ok(moment.from <= now && now < moment.target, time);
      assert.equal(clock(moment.target), moment.time, time);
      const progress = view.getProgress(moment.from, moment.target, +now);
      // Only ever moves forward, and starts again with each new event.
      if (lastTarget === +moment.target) assert.ok(progress > last, time);
      else if (lastTarget) assert.equal(progress, 0, time);
      last = progress;
      lastTarget = +moment.target;
      assert.doesNotMatch(say(moment), /No prayer now|Next/, time);
    }
  }
});

test('progress', () => {
  const t = (minute) => new Date(minute * 60_000);
  assert.deepEqual([-5, 0, 15, 50, 85, 100, 140].map((m) => view.getProgress(t(0), t(100), +t(m))), [0, 0, 0.15, 0.5, 0.85, 1, 1]);
  // Nothing is made up when a time is missing, wrong or the same.
  for (const [from, target] of [[null, t(1)], [t(1), null], [t(5), t(5)], [t(6), t(5)], [new Date(NaN), t(5)]]) assert.equal(view.getProgress(from, target, +t(1)), null);
});

test('Friday: Dhuhr is never mistaken for a Jummah jamaat', () => {
  const extra = { jumuah: ['12:45', '13:30'] };
  const expected = {
    '08:30': 'sunrise | Ishraq begins | 08:45 | 08:25-08:45 | Dhuhr begins 12:10',
    '10:15': 'dhuhr | First Jummah | 12:45 | 08:45-12:45 | Second Jummah 13:30',
    '12:10': 'dhuhr | First Jummah | 12:45 | 08:45-12:45 | Second Jummah 13:30',
    '12:45': 'dhuhr | Second Jummah | 13:30 | 12:45-13:30 | Asr begins 14:08',
    '13:30': 'dhuhr | Asr begins | 14:08 | 13:30-14:08 | Jamaat 14:30',
  };
  for (const [time, text] of Object.entries(expected)) assert.equal(say(at(time, FRI, extra)), text, time);
  assert.equal(at('12:20', FRI, { jumuah: ['12:45'] }).title, 'Jummah', 'only one');
  const row = view.getHomeTable(day(FRI), null, extra.jumuah).rows[2];
  assert.deepEqual([row.label, row.jamaat, row.secondJamaat], ['Jummah', '12:45', '13:30']);
});

test('the Jummah strip: tomorrow, today, between the two, and gone', () => {
  const strip = (date, time) => view.getOccasionTimes(['12:45', '13:30'], FRI, createLondonDateTime(date, time)).map((entry) => `${entry.label} ${entry.time} ${entry.state}`).join(', ');
  const both = '1st 12:45 next, 2nd 13:30 later';
  assert.equal(strip(new Date('2026-12-31T12:00:00Z'), '09:00'), both);
  assert.equal(strip(FRI, '12:44'), both);
  for (const time of ['12:45', '13:29', '13:44']) assert.equal(strip(FRI, time), '1st 12:45 past, 2nd 13:30 next', time);
  assert.equal(strip(FRI, '13:45'), '');
  assert.deepEqual(view.getOccasionTimes([], FRI, FRI), []);
});

test('Eid keeps Fajr Jamaat first, then each Eid jamaat', () => {
  const extra = { eid: ['09:00', '10:00'] };
  assert.equal(say(at('07:00', TUE, extra)), 'fajr | Fajr Jamaat | 07:30 | 06:13-07:30 | Sunrise 08:25');
  assert.equal(say(at('08:50', TUE, extra)), 'sunrise | First Eid Jamaat | 09:00 | 08:45-09:00 | Second Eid Jamaat 10:00');
  assert.equal(say(at('09:30', TUE, extra)), 'dhuhr | Second Eid Jamaat | 10:00 | 09:00-10:00 | Dhuhr begins 12:10');
  assert.equal(say(at('10:30', TUE, extra)), 'dhuhr | Dhuhr begins | 12:10 | 10:00-12:10 | Jamaat 13:00');
});

test('the nights the clocks change: the countdown counts real hours', () => {
  // Isha jamaat 19:30 to Fajr 06:13 is 10h 43m by the clock: an hour less in March, an hour more in October.
  for (const [date, hours] of [['2026-03-28T12:00:00Z', 9], ['2026-10-24T12:00:00Z', 11], ['2026-11-10T12:00:00Z', 10]]) {
    const moment = at('19:30', new Date(date));
    assert.equal(moment.time, '06:13');
    assert.equal((moment.target - moment.from) / 60_000, hours * 60 + 43, date);
  }
});

test('timetable highlight', () => {
  const current = (clock) => {
    const now = createLondonDateTime(TUE, clock);
    const { rows, extras } = view.getHomeTable(day(TUE), now);
    return [...rows.filter((r) => r.state === 'current').map((r) => r.key), ...extras.filter((r) => r.current).map((r) => r.key)].join();
  };
  const expected = { '02:00': 'Isha', '07:00': 'Fajr', '08:30': 'Sunrise', '08:50': 'Ishraq', '10:00': 'Duha', '12:00': 'Zawaal', '12:10': 'Dhuhr', '14:21': 'Asr', '16:00': 'Maghrib', '23:00': 'Isha' };
  for (const [clock, name] of Object.entries(expected)) assert.equal(current(clock), name, clock);
  assert.ok(view.getHomeTable(day(TUE), null).rows.every((r) => r.state === 'upcoming'));
});

test('missing times: nothing is invented', () => {
  const now = createLondonDateTime(TUE, '22:00');
  const moment = view.getHomeMoment({ prayers: day(TUE), tomorrow: null, now });
  assert.equal(say(moment), "isha | Isha Jamaat | 19:30 | ?-? | Tomorrow's times are not available yet");
  assert.match(say(view.getHomeMoment({ prayers: day(TUE), tomorrow: null, now, loading: true })), /Loading tomorrow's times…$/);
  // Before Fajr without last night's times there is a countdown, but no progress.
  const early = view.getHomeMoment({ prayers: day(TUE), tomorrow: null, now: createLondonDateTime(TUE, '03:00') });
  assert.equal(early.from, null);
  assert.equal(clock(early.target), '06:13');
  assert.equal(view.getHomeMoment({ prayers: [], now }), null);
});

test('countdown wording', () => {
  const left = (seconds) => view.getCountdown(new Date(seconds * 1000), 0).map((part) => part.value + part.unit).join(' ');
  assert.deepEqual([35592, 3600, 3599, 2592, 598, 60, 59, 9, 0, -5].map(left), ['9h 53m 12s', '1h 00m 00s', '59m 59s', '43m 12s', '9m 58s', '1m 00s', '59s', '9s', '0s', '0s']);
  const spoken = (seconds) => view.speakCountdown(new Date(seconds * 1000), new Date(0));
  assert.deepEqual([494, 3600, 61, 45, 0].map(spoken), ['9 minutes', '1 hour', '2 minutes', '45 seconds', 'moments']);
});

test('donation pop-up rules', () => {
  const timing = { quietMinutesBeforeJamaat: 15, quietMinutesAfterJamaat: 15, quietDaysAfterDonation: 30 };
  const fresh = { enabled: true, frequency: 'weekly', lastSeenAt: null, lastDonatedAt: null, checkoutStartedAt: null };
  const t = (iso) => new Date(iso);
  const ask = (now, changes = {}, jamaats = []) => chooseReminder({ ...fresh, ...changes }, t(now), jamaats.map(t), timing);

  assert.equal(ask('2026-12-29T10:00Z'), 'standard');
  assert.equal(ask('2027-01-01T10:00Z'), 'friday');
  assert.equal(ask('2026-12-29T10:00Z', { enabled: false }), null, 'switched off');
  assert.equal(ask('2026-12-29T20:00Z', { lastSeenAt: +t('2026-12-29T07:00Z') }), null, 'once a day');
  assert.equal(ask('2026-12-31T10:00Z', { lastSeenAt: +t('2026-12-28T10:00Z') }), null, 'once a week');
  assert.equal(ask('2027-01-01T10:00Z', { lastSeenAt: +t('2026-12-28T10:00Z') }), 'friday', 'Friday is extra');
  assert.equal(ask('2027-01-03T10:00Z', { lastSeenAt: +t('2027-01-01T10:00Z') }), null, 'Sunday is the same week');
  assert.equal(ask('2027-01-04T10:00Z', { lastSeenAt: +t('2027-01-01T10:00Z') }), 'standard', 'Monday is a new week');
  assert.equal(ask('2026-12-29T10:00Z', { frequency: 'fridays' }), null);
  assert.equal(ask('2027-01-08T10:00Z', { frequency: 'monthly', lastSeenAt: +t('2027-01-01T10:00Z') }), null);
  assert.equal(ask('2027-02-02T10:00Z', { frequency: 'monthly', lastSeenAt: +t('2027-01-01T10:00Z') }), 'standard');
  const jamaat = ['2026-12-29T13:00Z'];
  assert.equal(ask('2026-12-29T12:44Z', {}, jamaat), 'standard');
  for (const near of ['12:45', '12:59', '13:14']) assert.equal(ask(`2026-12-29T${near}Z`, {}, jamaat), null, near);
  assert.equal(ask('2026-12-29T13:15Z', {}, jamaat), 'standard');
  assert.equal(ask('2027-01-20T10:00Z', { lastDonatedAt: +t('2026-12-29T10:00Z') }), null, 'just donated');
  assert.equal(ask('2027-01-29T10:00Z', { lastDonatedAt: +t('2026-12-29T10:00Z') }), 'friday', '30 days later');
  assert.equal(ask('2026-12-29T10:00Z', { checkoutStartedAt: +t('2026-12-29T09:30Z') }), null, 'back from paying');
});

test('next prayer, and tomorrow\'s Fajr once Isha has begun', () => {
  const next = (clock) => {
    const found = view.getNextRow(view.getHomeTable(day(TUE), createLondonDateTime(TUE, clock)).rows);
    return `${found.key}${found.tomorrow ? ' tomorrow' : ''}`;
  };
  const expected = { '00:00': 'Fajr', '06:12': 'Fajr', '06:13': 'Dhuhr', '08:30': 'Dhuhr', '12:09': 'Dhuhr', '12:10': 'Asr', '14:08': 'Maghrib', '15:58': 'Isha', '18:05': 'Isha', '18:06': 'Fajr tomorrow', '23:59': 'Fajr tomorrow' };
  for (const [clock, name] of Object.entries(expected)) assert.equal(next(clock), name, clock);
});

test('the next change of jamaat, across the end of the year', () => {
  const days = [1, 2, 3].map((n) => ({ date: addLondonCalendarDays(FRI, n - 2), prayers: day(FRI).map((p) => (n === 3 && p.name === 'Asr' ? { ...p, iqamah: '14:45' } : p)) }));
  const change = view.findJamaatChange('Asr', '14:30', days);
  assert.equal(change.time, '14:45');
  assert.equal(change.date, days[2].date);
  assert.equal(view.findJamaatChange('Dhuhr', '13:00', days), null);
});

test('London clock matches Intl, hour by hour, including both clock changes', () => {
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  for (let time = Date.UTC(2024, 0, 1, 0, 59, 59); time < Date.UTC(2040, 0, 1); time += 3_600_000) {
    const date = new Date(time);
    const intl = Object.fromEntries(format.formatToParts(date).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));
    assert.deepEqual(getLondonDateParts(date), { year: intl.year, month: intl.month, day: intl.day, hour: intl.hour, minute: intl.minute, second: intl.second }, date.toISOString());
  }
});
