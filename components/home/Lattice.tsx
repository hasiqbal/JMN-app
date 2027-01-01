import React from 'react';
import { StyleSheet, View, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

/**
 * The metal screen around the masjid's entrance and windows, redrawn from the architect's picture:
 * twelve-petal roses on a square grid, each touching its four neighbours, with a small
 * four-sided star left between them. Worked out once, as one tile that repeats.
 */
const TILE = 100;
function drawTile(): string {
  const apothem = TILE / Math.SQRT2 / 2;
  const shoulder = apothem * 0.7;
  const heart = apothem * 0.36;
  const at = (cx: number, cy: number, radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  };
  const text = (points: number[][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
  // Each petal's sides carry straight on past its tip and meet the next petal's in the gap.
  const angleIn = Math.atan2(shoulder * Math.sin(Math.PI / 12), apothem - shoulder * Math.cos(Math.PI / 12));
  const reach = apothem * 0.3;
  const rose = (cx: number, cy: number) => Array.from({ length: 12 }, (_, k) => {
    const middle = k * 30 + 45;
    const tip = at(cx, cy, apothem, middle);
    const side = (sign: number) => at(cx, cy, shoulder, middle + 15 * sign);
    const beyond = (sign: number) => {
      const angle = (middle * Math.PI) / 180 + angleIn * sign;
      return [tip[0] + reach * Math.cos(angle), tip[1] + reach * Math.sin(angle)];
    };
    const touches = k % 3 === 0;
    return text([side(-1), tip, side(1)])
      + text([side(1), at(cx, cy, heart, middle + 15), at(cx, cy, heart * 0.78, middle)]) + text([at(cx, cy, heart * 0.78, middle), at(cx, cy, heart, middle - 15)])
      + (touches ? '' : text([beyond(-1), tip, beyond(1)]));
  }).join('');
  return [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE], [TILE / 2, TILE / 2]].map(([x, y]) => rose(x, y)).join('');
}
const PATH = drawTile();

type Props = { color: string; opacity: number; /** Size of one repeat, in points. */ size: number; id: string; style?: StyleProp<ViewStyle> };

/** A still, purely decorative background. */
export const Lattice = React.memo(function Lattice({ color, opacity, size, id, style }: Props) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.layer, { opacity }, style]}>
      <Svg height="100%" width="100%">
        <Defs>
          <Pattern height={size} id={id} patternUnits="userSpaceOnUse" viewBox={`0 0 ${TILE} ${TILE}`} width={size}>
            <Path d={PATH} fill="none" stroke={color} strokeLinejoin="round" strokeWidth={3.4} />
          </Pattern>
        </Defs>
        <Rect fill={`url(#${id})`} height="100%" width="100%" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({ layer: { overflow: 'hidden', pointerEvents: 'none' } });
