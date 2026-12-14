export function Flame({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M12 2c.6 3.2-1.2 4.9-2.7 6.7C7.8 10.5 7 12 7 14a5 5 0 0 0 10 0c0-1.7-.7-3-1.6-4.2-.2 1-.8 1.7-1.6 2 .5-3.3-.2-7.1-1.8-9.8Z" />
    </svg>
  );
}

export function Star({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" />
    </svg>
  );
}
