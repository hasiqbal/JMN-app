/**
 * NightModeToggle.tsx
 * Switch-style Day/Night toggle used in headers.
 */
import React from 'react';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Radius } from '@/constants/theme';

interface Props {
  nightMode: boolean;
  onToggle: () => void;
  size?: 'md' | 'sm';
}

export function NightModeToggle({ nightMode, onToggle, size = 'md' }: Props) {
  const isSm = size === 'sm';
  return (
    <TouchableOpacity
      onPress={onToggle}
      activeOpacity={0.75}
      style={[
        styles.container,
        isSm && styles.containerSm,
        nightMode ? styles.containerNight : styles.containerDay,
      ]}
    >
      <Text
        style={[
          styles.sideLabel,
          isSm && styles.sideLabelSm,
          !nightMode ? styles.sideLabelActiveDay : styles.sideLabelInactive,
        ]}
      >
        Day
      </Text>

      <View
        style={[
          styles.switchTrack,
          isSm && styles.switchTrackSm,
          nightMode ? styles.trackNight : styles.trackDay,
        ]}
      >
        <View style={[styles.thumb, isSm && styles.thumbSm, nightMode ? styles.thumbNight : styles.thumbDay]}>
          <MaterialIcons
            name={nightMode ? 'nights-stay' : 'wb-sunny'}
            size={isSm ? 11 : 13}
            color={nightMode ? '#ebe7d9' : '#85601a'}
          />
        </View>
      </View>

      <Text
        style={[
          styles.sideLabel,
          isSm && styles.sideLabelSm,
          nightMode ? styles.sideLabelActiveNight : styles.sideLabelInactive,
        ]}
      >
        Night
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  containerSm: {
    gap: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  containerNight: {
    backgroundColor: '#1a2b25',
    borderColor: '#1f6852',
  },
  containerDay: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.border,
  },
  sideLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  sideLabelSm: {
    fontSize: 12.5,
  },
  sideLabelActiveDay: {
    color: '#17413a',
  },
  sideLabelActiveNight: {
    color: '#ebe7d9',
  },
  sideLabelInactive: {
    color: Colors.textSubtle,
    opacity: 0.8,
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },
  switchTrackSm: {
    width: 32,
    height: 18,
  },
  trackDay: {
    backgroundColor: '#f0ecdf',
    borderColor: '#f3dba0',
    alignItems: 'flex-start',
  },
  trackNight: {
    backgroundColor: '#12352f',
    borderColor: '#1f6852',
    alignItems: 'flex-end',
  },
  thumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbSm: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  thumbDay: {
    backgroundColor: '#f3e7c4',
  },
  thumbNight: {
    backgroundColor: '#1a2b25',
  },
});
