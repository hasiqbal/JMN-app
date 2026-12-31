import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/** A ring of beads with a tassel. */
const TASBIH_BEADS = Array.from({ length: 11 }, (_, index) => {
  const angle = (index / 11) * 2 * Math.PI + Math.PI / 2 + 0.285;
  return { cx: 12 + 7.2 * Math.cos(angle), cy: 9.6 + 7.2 * Math.sin(angle) };
});

export function TasbihIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      {TASBIH_BEADS.map((bead) => <Circle key={bead.cx} cx={bead.cx} cy={bead.cy} r={1.55} fill={color} />)}
      <Path d="M11.2 17.2h1.6v2.2l1 3.1h-3.6l1-3.1z" fill={color} />
    </Svg>
  );
}
