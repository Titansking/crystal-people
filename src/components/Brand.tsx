export function Brand({ size = "md" }: { size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-10 w-10" : "h-7 w-7";
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className={box} aria-hidden>
        <rect width="32" height="32" rx="8" fill="#1b1b19" />
        <path d="M16 6 25 13 16 26 7 13Z" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M7 13h18M12 13l4 13 4-13M12 13l4-7 4 7" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" opacity=".7" />
      </svg>
      <div className="leading-tight">
        <div className={size === "lg" ? "text-lg font-semibold" : "text-sm font-semibold"}>Crystal People</div>
        {size === "lg" && <div className="text-xs text-ink-3">Crystal Group · Monthly check-ins</div>}
      </div>
    </div>
  );
}
