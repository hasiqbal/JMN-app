import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';

import { Colors, Radius, Spacing } from '@/constants/theme';
import { NIGHT_PALETTE } from '@/constants/nightPalette';
import { useQaseedahNightMode } from '@/hooks/useQaseedahNightMode';

type ViewerParams = {
  url?: string | string[];
  title?: string | string[];
};

function normalizeParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

const ENABLE_PINCH_ZOOM_SCRIPT = `
(function () {
  var head = document.head || document.getElementsByTagName('head')[0];
  if (!head) return;

  var existing = document.querySelector('meta[name="viewport"]');
  if (existing) {
    existing.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, minimum-scale=0.5, user-scalable=yes');
    return;
  }

  var meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=5.0, minimum-scale=0.5, user-scalable=yes';
  head.appendChild(meta);
})();
true;
`;

export default function QaseedahViewerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { nightMode } = useQaseedahNightMode();
  const N = nightMode ? NIGHT_PALETTE : null;
  const params = useLocalSearchParams<ViewerParams>();

  const rawUrl = normalizeParam(params.url).trim();
  const title = normalizeParam(params.title).trim() || 'Attachment';
  const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }, N && { backgroundColor: N.bg }]}>
      <ScreenHeader night={nightMode} onBack={() => router.back()} title={title} />

      {!safeUrl ? (
        <View style={[styles.errorCard, N && { borderColor: N.border, backgroundColor: N.surfaceAlt }]}>
          <Text style={[styles.errorText, N && { color: N.textMuted }]}>This attachment could not be opened.</Text>
        </View>
      ) : (
        <WebView
          source={{ uri: safeUrl }}
          style={styles.webview}
          javaScriptEnabled
          injectedJavaScriptBeforeContentLoaded={ENABLE_PINCH_ZOOM_SCRIPT}
          setBuiltInZoomControls
          setDisplayZoomControls={false}
          scalesPageToFit
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={N ? N.accent : Colors.primary} />
              <Text style={[styles.loadingText, N && { color: N.textSub }]}>Loading…</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  webview: {
    flex: 1,
    backgroundColor: '#fbf8ef',
  },
  loadingOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13.5,
    color: Colors.textSubtle,
  },
  errorCard: {
    margin: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: 14.5,
    color: Colors.textSubtle,
  },
});
