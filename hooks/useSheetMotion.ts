import React from 'react';
import { Animated, Easing, PanResponder, useWindowDimensions } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** Opening, closing and pulling down for a sheet at the bottom of the screen. */
export function useSheetMotion(visible: boolean, onClose: () => void) {
  const { height } = useWindowDimensions();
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
      duration: reducedMotion ? 120 : visible ? 300 : 220,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [drag, mounted, open, reducedMotion, visible]);

  const closeRef = React.useRef(onClose);
  React.useEffect(() => { closeRef.current = onClose; }, [onClose]);
  const [pan] = React.useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, move) => move.dy > 6 && move.dy > Math.abs(move.dx),
    onPanResponderMove: (_, move) => drag.setValue(Math.max(0, move.dy)),
    onPanResponderRelease: (_, move) => {
      if (move.dy > 90 || move.vy > 0.8) closeRef.current();
      else Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(),
  }));

  return {
    mounted,
    dimStyle: { opacity: open },
    sheetStyle: {
      opacity: reducedMotion ? open : 1,
      transform: [{
        translateY: reducedMotion ? 0 : Animated.add(drag, open.interpolate({ inputRange: [0, 1], outputRange: [height * 0.85, 0] })),
      }],
    },
    /** Put these on the top of the sheet: pull it down to close. */
    dragHandlers: pan.panHandlers,
  };
}
