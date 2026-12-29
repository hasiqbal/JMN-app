import React from 'react';
import {
  ActivityIndicator, Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Heart from 'lucide-react-native/dist/esm/icons/heart';
import X from 'lucide-react-native/dist/esm/icons/x';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font } from '@/components/home/homeText';
import { PressScale } from '@/components/home/PressScale';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getOptionAmount, getOptionLabel, isCustomOption, sortOptions } from '@/services/donationOptionView';
import type { AppDonationOption } from '@/services/donationService';
import type { DonationFrequency } from '@/constants/donationTypes';

const { colours, popup, popupTiming, spacing } = HOMEPAGE;
type Look = Record<
  'sheet' | 'title' | 'text' | 'soft' | 'control' | 'controlOn' | 'controlOnText' | 'controlText'
  | 'card' | 'cardLine' | 'cardText' | 'cardOn' | 'cardOnLine' | 'cardOnText' | 'link', string>;
const FRIDAY: Look = {
  sheet: colours.jumuahGreen, title: colours.goldLight, text: '#e4eee8', soft: '#c9dcd2',
  control: '#062a1f', controlOn: colours.goldLight, controlOnText: colours.goldText, controlText: '#d5e5dc',
  card: '#ffffff12', cardLine: '#dcb86899', cardText: '#ffffff',
  cardOn: colours.goldLight, cardOnLine: colours.goldLight, cardOnText: colours.goldText, link: colours.goldLight,
};
const standardLook = (p: PagePalette): Look => ({
  sheet: p.sheet, title: p.text, text: p.softText, soft: p.softText,
  control: p.sheetControl, controlOn: colours.emerald, controlOnText: '#ffffff', controlText: p.softText,
  card: p.card, cardLine: p.cardLine, cardText: p.text,
  cardOn: p.cardSelected, cardOnLine: p.accent, cardOnText: p.accent, link: p.accent,
});

export type DonationThanks = { title: string; monthly: boolean; at: Date };

type Props = {
  visible: boolean;
  variant: 'standard' | 'friday';
  palette: PagePalette;
  options: AppDonationOption[];
  optionsLoading: boolean;
  frequency: DonationFrequency;
  selected: AppDonationOption | null;
  message: string | null;
  busy: boolean;
  thanks: DonationThanks | null;
  onFrequency: (frequency: DonationFrequency) => void;
  onSelect: (option: AppDonationOption) => void;
  onDonate: () => void;
  onClose: () => void;
};

function describe(option: AppDonationOption | null): string {
  if (!option) return 'Choose an amount to continue.';
  if (isCustomOption(option)) return 'You choose the amount on Stripe’s secure page.';
  const amount = getOptionAmount(option);
  const name = amount === null ? option.title : `£${amount}`;
  return `${name}${option.frequency === 'monthly' ? ' every month' : ', one time'}. You confirm securely on Stripe.`;
}

/** The donation pop-up. Nothing is charged here: Stripe takes the payment after its own confirmation. */
export function DonationSheet(props: Props) {
  const { visible, variant, thanks, onClose, options, frequency, selected } = props;
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [open] = React.useState(() => new Animated.Value(0));
  const [drag] = React.useState(() => new Animated.Value(0));
  const [mounted, setMounted] = React.useState(visible);
  if (visible && !mounted) setMounted(true);

  React.useEffect(() => {
    if (!mounted) return;
    if (visible) drag.setValue(0);
    Animated.timing(open, {
      toValue: visible ? 1 : 0,
      duration: reducedMotion ? 120 : visible ? 380 : 230,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [drag, mounted, open, reducedMotion, visible]);

  const closeRef = React.useRef(onClose);
  React.useEffect(() => { closeRef.current = onClose; }, [onClose]);
  // Pull the picture down to close.
  const [pan] = React.useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, move) => move.dy > 6 && move.dy > Math.abs(move.dx),
    onPanResponderMove: (_, move) => drag.setValue(Math.max(0, move.dy)),
    onPanResponderRelease: (_, move) => {
      if (move.dy > 90 || move.vy > 0.8) closeRef.current();
      else Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 3 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
  }));

  const friday = variant === 'friday' || !!thanks;
  const look = friday ? FRIDAY : standardLook(props.palette);
  const words = variant === 'friday' ? popup.friday : popup;
  const shown = React.useMemo(
    () => sortOptions(options.filter((option) => option.frequency === frequency), frequency === 'one-off' ? popup.amounts : []),
    [frequency, options],
  );
  const pictureHeight = Math.max(96, Math.min(196, window.height - insets.top - insets.bottom - 460));
  const columns = shown.length === 5 ? 5 : Math.min(4, Math.max(2, shown.length));

  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: open }]}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.sheet, {
          backgroundColor: look.sheet,
          maxHeight: window.height - insets.top - 12,
          opacity: reducedMotion ? open : 1,
          transform: [{
            translateY: reducedMotion ? 0 : Animated.add(drag, open.interpolate({ inputRange: [0, 1], outputRange: [window.height * 0.85, 0] })),
          }],
        }]}
      >
        <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
          <View {...pan.panHandlers} style={{ height: pictureHeight, overflow: 'hidden' }}>
            <Image
              source={friday ? popup.friday.picture : popup.picture}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition={friday ? 'top' : { left: '50%', top: '30%' }}
            />
            {!friday ? (
              <View style={styles.band}>
                <Image source={HOMEPAGE.lattice} style={styles.bandPattern} contentFit="cover" />
              </View>
            ) : null}
          </View>

          <View style={[styles.body, friday && styles.bodyFriday, { paddingBottom: Math.max(insets.bottom, 12) + (insets.bottom > 20 ? 0 : 4) }]}>
            {friday ? (
              <View style={styles.fridayPattern}>
                {[0, 1].map((line) => <Image key={line} source={HOMEPAGE.lattice} style={styles.fridayLattice} contentFit="cover" />)}
                <LinearGradient colors={[`${colours.jumuahGreen}00`, colours.jumuahGreen]} style={StyleSheet.absoluteFill} />
              </View>
            ) : null}

            {thanks ? (
              <View style={styles.thanks}>
                <Heart color={colours.goldLight} fill={colours.goldLight} size={30} />
                <Text accessibilityRole="header" style={[styles.title, styles.thanksTitle]}>{popup.thanks.title}</Text>
                <Text style={[styles.text, styles.thanksText]}>{popup.thanks.message}</Text>
                <View style={styles.details}>
                  {[
                    ['Donation', thanks.title],
                    ['Type', thanks.monthly ? 'Monthly' : 'One-off'],
                    ['Date', thanks.at.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })],
                  ].map(([label, value]) => (
                    <View key={label} style={styles.detail}>
                      <Text style={styles.detailLabel}>{label}</Text>
                      <Text style={styles.detailValue}>{value}</Text>
                    </View>
                  ))}
                </View>
                <Text style={[styles.note, { color: look.soft, marginBottom: 14 }]}>
                  Donation reminders are now off for {popupTiming.quietDaysAfterDonation} days.
                </Text>
                <PressScale onPress={onClose} outerStyle={styles.stretch} style={styles.donate}>
                  <Text style={styles.donateText}>Done</Text>
                </PressScale>
              </View>
            ) : (
              <>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.title, { color: look.title }]}>{words.title}</Text>
                <Text maxFontSizeMultiplier={1.4} style={[styles.text, { color: look.text }]}>{words.message}</Text>

                <View accessibilityRole="tablist" style={[styles.toggle, { backgroundColor: look.control }]}>
                  {(['one-off', 'monthly'] as const).map((value) => {
                    const on = frequency === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: on }}
                        onPress={() => props.onFrequency(value)}
                        style={[styles.toggleItem, on && { backgroundColor: look.controlOn }]}
                      >
                        <Text maxFontSizeMultiplier={1.3} style={[styles.toggleText, { color: on ? look.controlOnText : look.controlText }]}>
                          {value === 'one-off' ? 'One-off' : 'Monthly'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View accessibilityRole="radiogroup" style={styles.amounts}>
                  {shown.map((option) => {
                    const on = selected?.id === option.id;
                    const label = getOptionLabel(option);
                    const long = label.length > 9;
                    return (
                      <PressScale
                        key={option.id}
                        accessibilityLabel={option.title}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        disabled={props.busy}
                        onPress={() => props.onSelect(option)}
                        outerStyle={[styles.amountOuter, { width: long ? '100%' : `${100 / columns}%` }]}
                        style={[
                          styles.amount,
                          { backgroundColor: on ? look.cardOn : look.card, borderColor: on ? look.cardOnLine : look.cardLine, borderWidth: on ? 2.5 : 1.5 },
                        ]}
                      >
                        <Text maxFontSizeMultiplier={1.2} style={[styles.amountText, columns === 5 && styles.amountSmall, { color: on ? look.cardOnText : look.cardText }]}>
                          {label}
                        </Text>
                      </PressScale>
                    );
                  })}
                  {shown.length === 0 ? (
                    <Text style={[styles.note, styles.stretch, { color: look.soft }]}>
                      {props.optionsLoading ? 'Loading amounts…' : 'No amounts are available right now. Please try again later.'}
                    </Text>
                  ) : null}
                </View>

                <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.4} style={[styles.note, { color: look.soft }]}>
                  {props.message ?? describe(selected)}
                  {!props.message && selected ? '\nGift Aid is offered at payment.' : ''}
                </Text>
                <PressScale
                  accessibilityState={{ disabled: !selected || props.busy, busy: props.busy }}
                  disabled={!selected || props.busy}
                  onPress={props.onDonate}
                  outerStyle={!selected && styles.donateOff}
                  style={styles.donate}
                >
                  {props.busy
                    ? <ActivityIndicator color={colours.goldText} />
                    : <Text maxFontSizeMultiplier={1.3} style={styles.donateText}>{popup.donateLabel}</Text>}
                </PressScale>
                <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.later, pressed && styles.pressed]}>
                  <Text maxFontSizeMultiplier={1.3} style={[styles.laterText, { color: look.link }]}>{popup.dismissLabel}</Text>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <X color="#17241e" size={23} strokeWidth={2.1} />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: '#04100bb0' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden',
    width: '100%', maxWidth: 560, marginHorizontal: 'auto',
  },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 36, borderTopWidth: 2, borderTopColor: '#dcb868', backgroundColor: colours.emerald },
  bandPattern: { ...StyleSheet.absoluteFillObject, opacity: 0.32 },
  body: { paddingHorizontal: spacing.side, paddingTop: 19 },
  bodyFriday: { borderTopWidth: 2, borderTopColor: '#dcb868' },
  fridayPattern: { position: 'absolute', left: 0, right: 0, top: 0, height: 220, overflow: 'hidden' },
  fridayLattice: { width: '100%', height: 110, opacity: 0.1 },
  title: { ...font.bold, fontSize: 27, lineHeight: 33, letterSpacing: -0.5, paddingRight: 8 },
  text: { ...font.regular, fontSize: 17, lineHeight: 24, marginTop: 4 },
  toggle: { flexDirection: 'row', minHeight: 50, borderRadius: 9, padding: 4, marginTop: 15 },
  toggleItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  toggleText: { ...font.semi, fontSize: 17 },
  amounts: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: 8 },
  amountOuter: { padding: 4 },
  amount: { minHeight: 54, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  amountText: { ...font.bold, fontSize: 19, textAlign: 'center' },
  amountSmall: { fontSize: 17.5 },
  note: { ...font.regular, fontSize: 14.5, lineHeight: 20, textAlign: 'center', marginTop: 8, marginBottom: 11 },
  donate: { minHeight: 56, borderRadius: 8, backgroundColor: colours.gold, alignItems: 'center', justifyContent: 'center' },
  donateOff: { opacity: 0.5 },
  donateText: { ...font.bold, color: colours.goldText, fontSize: 19 },
  later: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  laterText: { ...font.semi, fontSize: 17 },
  close: {
    position: 'absolute', top: 14, right: 14, width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffffff',
    alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ web: {}, default: { elevation: 3, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } } }),
  },
  pressed: { opacity: 0.6 },
  thanks: { alignItems: 'center', paddingTop: 6 },
  thanksTitle: { color: colours.goldLight, fontSize: 30, lineHeight: 37, marginTop: 6, textAlign: 'center' },
  thanksText: { color: '#ffffff', fontSize: 18, lineHeight: 26, textAlign: 'center' },
  details: { alignSelf: 'stretch', marginTop: 18, borderTopWidth: 1, borderTopColor: '#ffffff30' },
  detail: { minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderBottomWidth: 1, borderBottomColor: '#ffffff30' },
  detailLabel: { ...font.regular, color: '#c9dcd2', fontSize: 16.5 },
  detailValue: { ...font.bold, color: '#ffffff', fontSize: 16.5, flexShrink: 1, textAlign: 'right' },
  stretch: { alignSelf: 'stretch', width: '100%' },
});
