import React from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  /** Layout of the touchable itself, such as `flex: 1`. */
  outerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/** A button that dips slightly under the finger. */
export function PressScale({ style, outerStyle, children, onPressIn, onPressOut, ...rest }: Props) {
  const [pressed] = React.useState(() => new Animated.Value(0));
  const move = (toValue: number) => Animated.spring(pressed, {
    toValue, useNativeDriver: true, speed: 50, bounciness: toValue ? 0 : 4,
  }).start();

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={outerStyle}
      onPressIn={(event) => { move(1); onPressIn?.(event); }}
      onPressOut={(event) => { move(0); onPressOut?.(event); }}
    >
      <Animated.View
        style={[style, {
          opacity: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }),
          transform: [{ scale: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.965] }) }],
        }]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
