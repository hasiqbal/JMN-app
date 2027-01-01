import React from 'react';
import { Animated, Easing, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';

type Props = Omit<TextProps, 'style' | 'children'> & {
  children: string;
  style?: StyleProp<TextStyle>;
  boxStyle?: StyleProp<ViewStyle>;
  /** How far the words travel, in points. */
  travel: number;
  duration?: number;
  still: boolean;
};

/** Words that change by rolling up a little as they fade into the new ones. At rest it is one plain Text. */
export const RollingText = React.memo(function RollingText({ children, style, boxStyle, travel, duration = 220, still, ...rest }: Props) {
  const [roll, setRoll] = React.useState(() => ({ text: children, old: null as string | null, shown: new Animated.Value(1) }));
  if (roll.text !== children) {
    setRoll({ text: children, old: still ? null : roll.text, shown: new Animated.Value(still ? 1 : 0) });
  }
  const { old, shown } = roll;
  React.useEffect(() => {
    if (old === null) return;
    const animation = Animated.timing(shown, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start(({ finished }) => {
      if (finished) setRoll((current) => (current.shown === shown ? { ...current, old: null } : current));
    });
    return () => animation.stop();
  }, [duration, old, shown]);

  const move = (from: number, to: number) => ({ transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }] });
  return (
    <View style={boxStyle}>
      {old !== null ? (
        <Animated.Text {...rest} style={[style, { position: 'absolute', left: 0, right: 0, opacity: shown.interpolate({ inputRange: [0, 0.7], outputRange: [1, 0], extrapolate: 'clamp' }) }, move(0, -travel)]}>
          {old}
        </Animated.Text>
      ) : null}
      <Animated.Text {...rest} style={[style, { opacity: shown }, move(travel, 0)]}>{roll.text}</Animated.Text>
    </View>
  );
});
