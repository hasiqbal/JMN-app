import type { AppDonationOption } from '@/services/donationService';

/** The whole-pound amount in an option's title ("£25 monthly" gives 25), or null for "choose your own". */
export function getOptionAmount(option: Pick<AppDonationOption, 'title'>): number | null {
  const match = option.title.match(/£\s*(\d+(?:\.\d{1,2})?)/);
  return match ? Number(match[1]) : null;
}

export function isCustomOption(option: Pick<AppDonationOption, 'title'>): boolean {
  return getOptionAmount(option) === null && /custom|other|own|any/i.test(option.title);
}

export function getOptionLabel(option: Pick<AppDonationOption, 'title'>): string {
  const amount = getOptionAmount(option);
  if (amount !== null) return `£${amount}`;
  return isCustomOption(option) ? 'Other' : option.title;
}

/** Amounts named in the settings first and in that order, then any others, then "Other". */
export function sortOptions(options: readonly AppDonationOption[], order: readonly number[] = []): AppDonationOption[] {
  const rank = (option: AppDonationOption) => {
    const amount = getOptionAmount(option);
    if (amount === null) return 1e9;
    const index = order.indexOf(amount);
    return index >= 0 ? index : 1e6 + amount;
  };
  return [...options].sort((a, b) => rank(a) - rank(b));
}
