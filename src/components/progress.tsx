export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-4 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-accent shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.12)] transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function Flame() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden fill="currentColor">
      <path d="M12 2c.6 3.2-1.2 4.9-2.7 6.7C7.8 10.5 7 12 7 14a5 5 0 0 0 10 0c0-1.7-.7-3-1.6-4.2-.2 1-.8 1.7-1.6 2 .5-3.3-.2-7.1-1.8-9.8Z" />
    </svg>
  );
}

function Star() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden fill="currentColor">
      <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" />
    </svg>
  );
}

export function StatPill({
  kind,
  value,
  caption,
  dim = false,
}: {
  kind: "streak" | "points";
  value: number;
  caption: string;
  dim?: boolean;
}) {
  return (
    <div
      className={`card flex flex-1 items-center gap-2 px-3 py-2.5 ${dim ? "opacity-70" : ""}`}
    >
      <span className={kind === "streak" ? "text-streak" : "text-accent-deep"}>
        {kind === "streak" ? <Flame /> : <Star />}
      </span>
      <span className="text-xl font-extrabold tabular-nums">{value}</span>
      <span className="text-xs leading-tight text-muted">{caption}</span>
    </div>
  );
}
