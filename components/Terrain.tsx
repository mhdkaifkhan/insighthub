// Original analytical illustration. Cross sections of a two-peak Gaussian surface.
const height = (x: number, y: number) =>
  1.3 * Math.exp(-((x - 0.24) ** 2 / 0.28 + (y + 0.12) ** 2 / 0.23)) +
  0.58 * Math.exp(-((x + 0.65) ** 2 / 0.18 + (y - 0.32) ** 2 / 0.28)) +
  0.11 * Math.exp(-((x - 0.77) ** 2 / 0.05 + (y - 0.51) ** 2 / 0.12));
const point = (x: number, y: number) => [
  278 + x * 155 + y * 90,
  178 + y * 49 - x * 16 - height(x, y) * 91,
];
export function Terrain() {
  return (
    <figure
      className="terrain"
      aria-label="Illustrated elevation study of a two-peak distribution"
    >
      <div className="plate-top">
        <span>
          <i /> SIGNAL ATLAS
        </span>
        <span>FIG. 01</span>
      </div>
      <svg
        viewBox="0 0 555 252"
        role="img"
        aria-label="Orange wireframe surface on a dark coordinate grid"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id="grid"
            width="23"
            height="23"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M23 0H0V23"
              fill="none"
              stroke="#3e4741"
              strokeWidth=".55"
            />
          </pattern>
        </defs>
        <rect width="555" height="252" fill="url(#grid)" />
        {[-1, -0.5, 0, 0.5, 1].map((x) => (
          <path
            key={x}
            d={"M" + point(x, -1).join(",") + "L" + point(x, 1).join(",")}
            stroke="#56625a"
            strokeDasharray="2 4"
          />
        ))}
        {Array.from({ length: 75 }, (_, i) => {
          const y = i / 37 - 1;
          const p = Array.from({ length: 110 }, (_, j) =>
            point(j / 54.5 - 1, y)
              .map((n) => n.toFixed(2))
              .join(","),
          ).join(" L");
          return (
            <path
              key={i}
              d={"M" + p}
              fill="none"
              stroke={
                "hsl(" + (17 + i * 0.12) + " 85% " + (56 + i * 0.16) + "%)"
              }
              strokeWidth={i % 5 === 0 ? 1.35 : 0.77}
            />
          );
        })}
        {Array.from({ length: 48 }, (_, i) => {
          const x = i / 23.5 - 1;
          return (
            <polyline
              key={i}
              points={Array.from({ length: 65 }, (_, j) =>
                point(x, j / 32 - 1).join(","),
              ).join(" ")}
              fill="none"
              stroke="#f39963"
              strokeWidth=".44"
              opacity=".72"
            />
          );
        })}
        <path
          d="M308 61V36H369"
          fill="none"
          stroke="#d9d9c9"
          strokeWidth=".8"
        />
        <circle cx="308" cy="61" r="2.3" fill="#ffd4b1" />
        <text x="376" y="39" fill="#d8d9c9" fontSize="9" fontFamily="monospace">
          μ₁
        </text>
        {[
          [14, 12],
          [541, 12],
          [14, 240],
          [541, 240],
        ].map(([x, y]) => (
          <path
            key={x + "-" + y}
            d={"M" + (x - 4) + " " + y + "h8M" + x + " " + (y - 4) + "v8"}
            stroke="#90978a"
            strokeWidth="1"
          />
        ))}
      </svg>
      <figcaption>
        <span>Density surface</span>
        <span>Gaussian mixture</span>
      </figcaption>
    </figure>
  );
}
