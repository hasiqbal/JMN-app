import AsyncStorage from '@react-native-async-storage/async-storage';
import { HOMEPAGE } from '@/constants/homepageConfig';
import type { ReminderRecord } from '@/services/donationReminderRules';

const KEY = 'jmn_donation_reminder_v1';
/** A return link only counts as a donation if this phone left for the payment page this recently. */
const CHECKOUT_VALID_MS = 24 * 3_600_000;

/** What someone chose before leaving for Stripe. Never holds card or personal details. */
export type PendingDonation = { title: string; monthly: boolean };

type Stored = ReminderRecord & { pending: PendingDonation | null };

const DEFAULTS: Stored = {
  enabled: true,
  frequency: HOMEPAGE.popupTiming.defaultFrequency,
  lastSeenAt: null,
  lastDonatedAt: null,
  checkoutStartedAt: null,
  pending: null,
};

let queue: Promise<unknown> = Promise.resolve();

async function read(): Promise<Stored> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Stored>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

/** Saves one after another, so two quick changes cannot overwrite each other. */
function save(change: (current: Stored) => Partial<Stored>): Promise<Stored> {
  const next = queue.then(async () => {
    const current = await read();
    const updated = { ...current, ...change(current) };
    await AsyncStorage.setItem(KEY, JSON.stringify(updated)).catch(() => {});
    return updated;
  });
  queue = next.catch(() => {});
  return next;
}

export const getDonationReminder = (): Promise<ReminderRecord> => queue.then(read);

export const setDonationReminderChoice = (choice: Partial<Pick<ReminderRecord, 'enabled' | 'frequency'>>) =>
  save(() => choice);

export const markDonationReminderSeen = () => save(() => ({ lastSeenAt: Date.now() }));

export const markCheckoutStarted = (pending: PendingDonation) =>
  save(() => ({ checkoutStartedAt: Date.now(), pending }));

/**
 * Call only when the payment provider has sent the person back through its
 * success link. Returns null when this phone had no payment under way.
 */
export async function confirmDonation(): Promise<PendingDonation | null> {
  let confirmed: PendingDonation | null = null;
  await save((current) => {
    const started = current.checkoutStartedAt;
    if (!current.pending || !started || Date.now() - started > CHECKOUT_VALID_MS) return {};
    confirmed = current.pending;
    return { pending: null, lastDonatedAt: Date.now() };
  });
  return confirmed;
}

export async function clearPendingDonation(): Promise<void> {
  await save(() => ({ pending: null }));
}
