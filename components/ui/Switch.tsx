import React from 'react';
import { Platform, Switch as NativeSwitch, type SwitchProps } from 'react-native';
import { Colors } from '@/constants/theme';

/** The app's switch: emerald when on, warm grey when off. */
export function Switch({ night, ...rest }: SwitchProps & { night?: boolean }) {
  const off = night ? '#4a5f54' : '#b9b6a5';
  return (
    <NativeSwitch
      {...(Platform.OS === 'web' ? { activeThumbColor: '#ffffff' } : null)}
      ios_backgroundColor={off}
      thumbColor="#ffffff"
      trackColor={{ false: off, true: night ? '#3b8f75' : Colors.primary }}
      {...rest}
    />
  );
}
