import React from 'react';
import { ActivityIndicator } from 'react-native';
import Moon from 'lucide-react-native/dist/esm/icons/moon';
import RefreshCw from 'lucide-react-native/dist/esm/icons/refresh-cw';
import Sun from 'lucide-react-native/dist/esm/icons/sun';
import { HeaderButton, ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Night } from '@/constants/theme';

type Props = {
  title: string;
  onBack: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  nightMode: boolean;
  onNightToggle: () => void;
  children?: React.ReactNode;
};

export function QaseedahHeader({ title, onBack, onRefresh, refreshing, nightMode, onNightToggle, children }: Props) {
  const ink = nightMode ? Night.text : Colors.forest;
  return (
    <ScreenHeader night={nightMode} onBack={onBack} title={title}>
      <HeaderButton label={nightMode ? 'Use day colours' : 'Use night colours'} night={nightMode} onPress={onNightToggle}>
        {nightMode ? <Sun color={ink} size={21} strokeWidth={1.75} /> : <Moon color={ink} size={21} strokeWidth={1.75} />}
      </HeaderButton>
      <HeaderButton disabled={refreshing} label="Refresh" night={nightMode} onPress={onRefresh}>
        {refreshing ? <ActivityIndicator color={nightMode ? Night.accent : Colors.primary} size="small" /> : <RefreshCw color={ink} size={20} strokeWidth={1.75} />}
      </HeaderButton>
      {children}
    </ScreenHeader>
  );
}
