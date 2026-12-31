// Map a flat card to a trapezoid between two points of a continuous wave.
// Equal projected seams at every offset keep the panels joined during drags.
export function panelTransform(
  slot: number,
  view: number,
  height: number,
  pitch: number,
) {
  const gap = Math.max(4, view * 0.0036);
  const edge = (step: number) =>
    pitch * (step * 0.744 + 0.145 * Math.tanh(1.5 * step));
  const left = edge(slot - 0.5) + gap,
    right = edge(slot + 0.5) - gap;
  if (left > view / 2 + 2 || right < -view / 2 - 2) return "";
  const scale = pitch * 2.36;
  const wave = (x: number) => Math.cos((2 * Math.PI * x) / scale);
  const top = (x: number) => height * (0.084 - 0.076 * wave(x));
  const bottom = (x: number) =>
    height * (0.938 + 0.045 * Math.min(1, Math.pow(x / (view * 0.5), 2)));
  const a = top(left),
    b = top(right);
  const h = bottom(left) - a;
  const ratio = h / (bottom(right) - b);
  return (
    "matrix3d(" +
    [
      (right * ratio - left) / pitch,
      (b * ratio - a) / pitch,
      0,
      (ratio - 1) / pitch,
      0,
      h / height,
      0,
      0,
      0,
      0,
      1,
      0,
      left,
      a,
      0,
      1,
    ].join(",") +
    ")"
  );
}
