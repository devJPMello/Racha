import Svg, { Path, Rect } from 'react-native-svg';

/** A marca: um círculo rachado ao meio. O mesmo desenho da web. */
export function Logo({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect width="48" height="48" rx="14" fill="#0b7a55" />
      <Path d="M22 6.5a14.5 14.5 0 0 0 0 29z" fill="#ffffff" />
      <Path d="M26 12.5a14.5 14.5 0 0 1 0 29z" fill="#9df0cb" />
    </Svg>
  );
}
