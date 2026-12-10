/**
 * The app mark: three ascending bars, the way a column of cards climbs toward "done".
 * Plain inline styles so it renders inside next/og ImageResponse too.
 */
export function AppMark({ size, padding = 0.22, radius = 0.22 }: { size: number; padding?: number; radius?: number }) {
  const inner = size * (1 - padding * 2);
  const bar = inner / 4.2;
  const gap = (inner - bar * 3) / 2;
  const heights = [0.45, 0.72, 1];
  return (
    <div
      style={{
        width: size,
        height: size,
        background: "#0c2f28",
        borderRadius: size * radius,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        paddingBottom: size * padding,
        gap,
      }}
    >
      {heights.map((h, i) => (
        <div
          key={i}
          style={{
            width: bar,
            height: inner * h,
            borderRadius: bar * 0.32,
            background: i === 2 ? "#73c3a8" : "#ecf7f3",
            opacity: i === 0 ? 0.55 : 1,
          }}
        />
      ))}
    </div>
  );
}
