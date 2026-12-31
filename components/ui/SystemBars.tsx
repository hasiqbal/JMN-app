import React, { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useNightMode } from '@/hooks/useNightMode';

/**
 * Keeps the phone's own clock, battery and bottom buttons readable. Without this they follow the
 * phone's dark mode, not the app's, and turn white on ivory. A screen with a dark picture at the
 * top adds its own `<StatusBar style="light" />` while it is showing.
 */
export function SystemBars() {
  const { nightMode } = useNightMode();

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    // Here "light" means a light bar, which has dark buttons.
    const apply = () => NavigationBar.setStyle(nightMode ? 'dark' : 'light');
    apply();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') apply(); });
    return () => subscription.remove();
  }, [nightMode]);

  return <StatusBar style={nightMode ? 'light' : 'dark'} />;
}
