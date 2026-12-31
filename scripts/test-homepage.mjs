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
  prayers: day(date), tomorrow: day(addLondonCalendarDays(date, 1)),
  now: new Date(createLondonDateTime(date, clock.slice(0, 5)).getTime() + Number(clock.slice(6) || 0) * 1000), ...extra,
});
const say = (m) => [m.sky, `${m.title} ${m.titleRest}`.trim(), m.time, m.inProgress ? 'now' : 'in', `${m.line} ${m.lineStrong}`.trim(), m.status].filter(Boolean).join(' | ');

test('an ordinary day, moment by moment', () => {
  const expected = {
    '02:00': "isha | Fajr begins | 06:13 | in | Jamaat 07:30",
    '06:12:59': "isha | Fajr begins | 06:13 | in | Jamaat 07:30",
    '06:13': 'fajr | Fajr Jamaat | 07:30 | in | Next, Sunrise 08:25',
    '07:30': 'fajr | Fajr Jamaat | 07:30 | now | Next, Sunrise 08:25',
    '07:45': 'fajr | Sunrise | 08:25 | in | Next, Dhuhr 12:10',
    '08:25': 'sunrise | Ishraq begins | 08:45 | in | Next, Dhuhr 12:10 | No prayer now',
    '09:24': 'sunrise | Dhuhr begins | 12:10 | in | Jamaat 13:00',
    '09:25': 'dhuhr | Dhuhr begins | 12:10 | in | Jamaat 13:00',
    '11:55': 'dhuhr | Dhuhr begins | 12:10 | in | Jamaat 13:00 | No prayer now',
    '12:10': 'dhuhr | Dhuhr Jamaat | 13:00 | in | Next, Asr 14:08',
    '13:00': 'dhuhr | Dhuhr Jamaat | 13:00 | now | Next, Asr 14:08',
    '13:15': 'dhuhr | Asr begins | 14:08 | in | Jamaat 14:30',
    '14:21:46': 'asr | Asr Jamaat | 14:30 | in | Next, Maghrib 15:58',
    '14:45': 'asr | Maghrib begins | 15:58 | in | Jamaat 15:58',
    '15:38': 'asr | Maghrib begins | 15:58 | in | Jamaat 15:58 | Makrooh time',
    '15:58': 'maghrib | Maghrib Jamaat | 15:58 | now | Next, Isha 18:06',
    '16:31': 'maghrib | Isha begins | 18:06 | in | Jamaat 19:30',
    '19:04': 'isha | Isha Jamaat | 19:30 | in | Next, Fajr 06:13',
    '23:30': 'isha | Fajr begins | 06:13 | in | Jamaat 07:30',
  };
  for (const [clock, text] of Object.entries(expected)) assert.equal(say(at(clock)), text, clock);
});

test('the line under the countdown is never about a jamaat that has gone', () => {
  const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
  for (let i = 0; i < 1440; i += 1) {
    const clock = `${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
    const moment = at(clock);
    assert.doesNotMatch(moment.line, /was/, clock);
    // After Isha the next prayer is tomorrow's Fajr.
    if (moment.line && i < minutes('18:06')) assert.ok(minutes(moment.lineStrong) >= i, `${clock} ${moment.line}`);
    if (moment.titleRest === 'begins' && moment.title !== 'Ishraq') assert.equal(moment.line, 'Jamaat', clock);
  }
});

test('Friday shows both Jummah jamaats', () => {
  const extra = { jumuah: ['12:45', '13:30'] };
  assert.equal(say(at('10:15', FRI, extra)), "dhuhr | 1st Jummah Jamaat | 12:45 | in | 2nd Jamaat 13:30");
  assert.equal(say(at('11:58', FRI, extra)), "dhuhr | 1st Jummah Jamaat | 12:45 | in | 2nd Jamaat 13:30 | No prayer now");
  assert.equal(say(at('12:20', FRI, extra)), "dhuhr | 1st Jummah Jamaat | 12:45 | in | 2nd Jamaat 13:30");
  assert.equal(say(at('12:50', FRI, extra)), "dhuhr | 1st Jummah Jamaat | 12:45 | now | 2nd Jamaat 13:30");
  assert.equal(say(at('13:10', FRI, extra)), "dhuhr | 2nd Jummah Jamaat | 13:30 | in | Next, Asr 14:08");
  assert.equal(say(at('13:50', FRI, extra)), "dhuhr | Asr begins | 14:08 | in | Jamaat 14:30");
  const row = view.getHomeTable(day(FRI), null, extra.jumuah).rows[2];
  assert.deepEqual([row.label, row.jamaat, row.secondJamaat], ["Jummah", '12:45', '13:30']);
});

test('Eid keeps Fajr Jamaat first, then each Eid jamaat', () => {
  const extra = { eid: ['09:00', '10:00'] };
  assert.equal(say(at('07:00', TUE, extra)), 'fajr | Fajr Jamaat | 07:30 | in | Next, Sunrise 08:25');
  assert.equal(say(at('08:50', TUE, extra)), 'sunrise | 1st Eid Jamaat | 09:00 | in | 2nd Jamaat 10:00');
  assert.equal(say(at('09:30', TUE, extra)), 'dhuhr | 2nd Eid Jamaat | 10:00 | in | Next, Dhuhr 12:10');
  assert.equal(say(at('10:30', TUE, extra)), 'dhuhr | Dhuhr begins | 12:10 | in | Jamaat 13:00');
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

test('last night of the timetable, with no times for tomorrow', () => {
  const now = createLondonDateTime(TUE, '22:00');
  const moment = view.getHomeMoment({ prayers: day(TUE), tomorrow: null, now });
  assert.equal(say(moment), "isha | Isha Jamaat was | 19:30 | in | Tomorrow's times are not available yet");
  assert.equal(moment.target, null);
});

test('countdown wording', () => {
  const left = (seconds) => view.formatCountdown(new Date(seconds * 1000), new Date(0));
  assert.deepEqual([494, 5640, 3600, 3601, 244, 9, 0].map(left), ['8m 14s', '1h 34m', '1h', '1h 1m', '4m 04s', '9s', '0s']);
  const spoken = (seconds) => view.speakCountdown(new Date(seconds * 1000), new Date(0));
  assert.deepEqual([494, 3600, 61, 0].map(spoken), ['8 minutes 14 seconds', '1 hour', '1 minute 1 second', 'moments']);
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
