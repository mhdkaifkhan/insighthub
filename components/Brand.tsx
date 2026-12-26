import Link from "next/link";
export function Mark() {
  return (
    <svg
      width="31"
      height="31"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#ed6539" />
      {[0, 1, 2, 3].map((n) => (
        <path
          key={n}
          d={"M" + (6 + n * 5) + " " + (20 - n * 3) + "v7l4-3v-7z"}
          fill="#fff8ed"
        />
      ))}
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="InsightHub home">
      <Mark />
      InsightHub
    </Link>
  );
}
