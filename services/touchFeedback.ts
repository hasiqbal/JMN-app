import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** The light tick phones give when something is picked. Silent on web and where it is switched off. */
export function tick(): void {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
}
