import React from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import ChevronLeft from 'lucide-react-native/dist/esm/icons/chevron-left';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font } from '@/components/home/homeText';

/** The links the payment server gives Stripe to return to. See supabase/functions/create-donation-checkout. */
const matches = (url: string, ...links: string[]) => links.some((link) => (url || '').toLowerCase().includes(link));
const isSuccess = (url: string) => matches(url, 'jmn://donation-success', 'example.com/jmn-donation-success');
const isCancel = (url: string) => matches(url, 'jmn://donation-cancel', 'example.com/jmn-donation-cancel');

/** Keeps Stripe's form within the screen width and the field being typed in above the keyboard. */
const PAGE_SCRIPT = `
(function () {
  try {
    const ensureViewport = () => {
      const head = document.head || document.getElementsByTagName('head')[0];
      let viewport = document.querySelector('meta[name="viewport"]');
      if (!viewport && head) {
        viewport = document.createElement('meta');
        viewport.setAttribute('name', 'viewport');
        head.appendChild(viewport);
      }
      if (viewport) viewport.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover');
      if (document.documentElement) document.documentElement.style.overflowX = 'hidden';
      if (document.body) {
        document.body.style.overflowX = 'hidden';
        document.body.style.maxWidth = '100vw';
      }
    };
    const centerActiveElement = () => {
      const active = document.activeElement;
      if (!active || typeof active.scrollIntoView !== 'function') return;
      try { active.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); } catch {}
    };
    const applyKeyboardInset = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      if (document.body) document.body.style.paddingBottom = inset > 0 ? (inset + 24) + 'px' : '0px';
      if (inset > 0) setTimeout(centerActiveElement, 100);
    };
    const run = () => { ensureViewport(); applyKeyboardInset(); };
    window.addEventListener('focusin', () => {
      applyKeyboardInset();
      setTimeout(centerActiveElement, 120);
      setTimeout(centerActiveElement, 420);
    });
    window.addEventListener('focusout', () => setTimeout(applyKeyboardInset, 120));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', applyKeyboardInset);
      window.visualViewport.addEventListener('scroll', applyKeyboardInset);
    }
    run();
    setTimeout(run, 250);
    setTimeout(run, 1200);
  } catch (error) {}
  true;
})();
`;

type Props = {
  url: string | null;
  onSuccess: () => void;
  onCancel: () => void;
  onClose: () => void;
  onFailed: () => void;
  openInBrowser: (url: string) => Promise<boolean>;
};

/** Stripe's own checkout page, shown inside the app on Android. */
export function DonationCheckout({ url, onSuccess, onCancel, onClose, onFailed, openInBrowser }: Props) {
  const insets = useSafeAreaInsets();
  /** Returns true when the address is one of our return links and has been dealt with. */
  const settle = (address: string): boolean => {
    if (isSuccess(address)) onSuccess();
    else if (isCancel(address)) onCancel();
    else return false;
    return true;
  };

  return (
    <Modal visible={!!url} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.bar}>
          <Pressable accessibilityLabel="Back to donation amounts" accessibilityRole="button" onPress={onClose} style={styles.action}>
            <ChevronLeft color={HOMEPAGE.colours.emerald} size={24} />
            <Text style={styles.actionText}>Back</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!url) return;
              void openInBrowser(url).then((opened) => {
                if (!opened) Alert.alert('Checkout error', 'Unable to open Stripe checkout in your browser.');
              });
            }}
            style={styles.action}
          >
            <Text style={styles.actionText}>Open in browser</Text>
          </Pressable>
        </View>
        {url ? (
          <WebView
            domStorageEnabled
            injectedJavaScript={PAGE_SCRIPT}
            javaScriptEnabled
            onError={(event) => { if (!settle(event.nativeEvent.url)) onFailed(); }}
            onNavigationStateChange={(state) => { settle(state.url); }}
            onShouldStartLoadWithRequest={(request) => !settle(request.url)}
            originWhitelist={['https://*', 'http://*', 'jmn://*']}
            renderLoading={() => (
              <View style={styles.loading}>
                <ActivityIndicator color={HOMEPAGE.colours.emerald} size="large" />
                <Text style={styles.loadingText}>Opening Stripe checkout…</Text>
              </View>
            )}
            source={{ uri: url }}
            startInLoadingState
            style={styles.page}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff' },
  bar: {
    flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10,
    borderBottomWidth: 1, borderBottomColor: HOMEPAGE.page.light.line,
  },
  action: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  actionText: { ...font.regular, color: HOMEPAGE.colours.emerald, fontSize: 15 },
  page: { flex: 1 },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: '#ffffff' },
  loadingText: { ...font.regular, color: HOMEPAGE.page.light.softText, fontSize: 15 },
});
