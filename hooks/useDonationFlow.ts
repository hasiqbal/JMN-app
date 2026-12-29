import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import type { DonationFrequency } from '@/constants/donationTypes';
import type { DonationThanks } from '@/components/home/DonationSheet';
import { getOptionAmount, isCustomOption } from '@/services/donationOptionView';
import {
  clearPendingDonation, confirmDonation, markCheckoutStarted, markDonationReminderSeen,
} from '@/services/donationReminderService';
import { createDonationCheckoutUrl, fetchDonationOptionsForApp, type AppDonationOption } from '@/services/donationService';

type Variant = 'standard' | 'friday';
/** Which amount is chosen: pounds, "other", a specific option, or nothing yet. */
type Pick = number | 'other' | { id: string } | null;
type OpenRequest = { frequency?: DonationFrequency; pick?: Pick; variant?: Variant };

const WEB_NOTICE = 'Payment opens in the JMN app on your phone. It is not available in a browser preview.';
const CANCELLED = 'Donation was cancelled before payment completion.';

/** The donation pop-up and the existing Stripe Checkout journey behind it. */
export function useDonationFlow() {
  const [options, setOptions] = useState<AppDonationOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [visible, setVisible] = useState(false);
  const [variant, setVariant] = useState<Variant>('standard');
  const [frequency, setFrequency] = useState<DonationFrequency>('one-off');
  const [pick, setPick] = useState<Pick>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState<DonationThanks | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const handled = useRef(false);
  const busyRef = useRef(false);

  const loadOptions = useCallback(async () => {
    setOptionsLoading(true);
    try {
      setOptions(await fetchDonationOptionsForApp());
    } catch {
      // Keep the amounts that are already on screen.
    } finally {
      setOptionsLoading(false);
    }
  }, []);

  useEffect(() => { void loadOptions(); }, [loadOptions]);

  const selected = useMemo(() => options.find((option) => {
    if (pick === null || option.frequency !== frequency) return false;
    if (pick === 'other') return isCustomOption(option);
    return typeof pick === 'number' ? getOptionAmount(option) === pick : option.id === pick.id;
  }) ?? null, [frequency, options, pick]);

  const open = useCallback((request: OpenRequest = {}) => {
    const nextFrequency = request.frequency ?? 'one-off';
    setVariant(request.variant ?? 'standard');
    setFrequency(nextFrequency);
    // A monthly gift is a commitment, so nobody is given one by default.
    setPick(request.pick !== undefined ? request.pick : nextFrequency === 'one-off' ? HOMEPAGE.popup.startingAmount : null);
    setMessage(null);
    setThanks(null);
    setVisible(true);
    void loadOptions();
    void markDonationReminderSeen();
  }, [loadOptions]);

  const close = useCallback(() => setVisible(false), []);

  const changeFrequency = useCallback((next: DonationFrequency) => {
    setFrequency(next);
    setMessage(null);
    setPick(next === 'one-off' ? HOMEPAGE.popup.startingAmount : null);
  }, []);

  const select = useCallback((option: AppDonationOption) => {
    setPick({ id: option.id });
    setMessage(null);
  }, []);

  const openInBrowser = useCallback(async (url: string): Promise<boolean> => {
    try {
      if (!(await Linking.canOpenURL(url))) return false;
      await Linking.openURL(url);
      return true;
    } catch (error) {
      console.error('[Donate] browser checkout fallback failed:', error);
      return false;
    }
  }, []);

  const donate = useCallback(async () => {
    if (!selected || busyRef.current) return;
    if (Platform.OS === 'web') {
      setMessage(WEB_NOTICE);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setMessage('Opening secure payment…');
    try {
      const url = await createDonationCheckoutUrl({
        priceSlot: selected.priceSlot,
        stripePriceId: selected.stripePriceId,
        optionId: selected.id,
        frequency: selected.frequency,
      });
      handled.current = false;
      await markCheckoutStarted({ title: selected.title, monthly: selected.frequency === 'monthly' });
      if (Platform.OS === 'ios') {
        if (!(await openInBrowser(url))) throw new Error('Could not open the browser');
      } else {
        setCheckoutUrl(url);
      }
      setMessage(null);
      setVisible(false);
    } catch (error) {
      console.error('[Donate] error:', error);
      void clearPendingDonation();
      setMessage('The payment page could not be opened. Nothing has been charged. Please check your connection and try again.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [openInBrowser, selected]);

  /** Only for Stripe's own success link. Opening the payment page is never treated as a donation. */
  const succeed = useCallback(async () => {
    if (handled.current) return;
    handled.current = true;
    setCheckoutUrl(null);
    const donation = await confirmDonation();
    if (!donation) return;
    setThanks({ ...donation, at: new Date() });
    setVisible(true);
  }, []);

  const cancel = useCallback(async () => {
    if (handled.current) return;
    handled.current = true;
    setCheckoutUrl(null);
    await clearPendingDonation();
    setThanks(null);
    setMessage(CANCELLED);
    setVisible(true);
  }, []);

  /** Someone closed the payment page themselves: go back to the amounts. */
  const leaveCheckout = useCallback(() => {
    setCheckoutUrl(null);
    setMessage(null);
    setVisible(true);
  }, []);

  /** The page did not load inside the app, so try the phone's browser. */
  const checkoutFailed = useCallback(async () => {
    const url = checkoutUrl;
    if (!url) return;
    setCheckoutUrl(null);
    if (await openInBrowser(url)) return;
    setMessage('The payment page could not be loaded. Nothing has been charged. Please try again.');
    setVisible(true);
  }, [checkoutUrl, openInBrowser]);

  return {
    options, loadOptions, open, succeed, cancel,
    isOpen: visible || !!checkoutUrl,
    checkout: { url: checkoutUrl, onSuccess: succeed, onCancel: cancel, onClose: leaveCheckout, onFailed: checkoutFailed, openInBrowser },
    sheet: {
      visible, variant, options, optionsLoading, frequency, selected, message, busy, thanks,
      onFrequency: changeFrequency, onSelect: select, onDonate: donate, onClose: close,
    },
  };
}
