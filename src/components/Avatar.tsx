import { initials } from "@/lib/users";

const tones = ["#e8e2d6", "#dfe7ee", "#e6e0f0", "#e2ece3", "#f0e3dc", "#ece9d8"];

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const tone = tones[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length];
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-medium text-ink-2"
      style={{ width: size, height: size, background: tone, fontSize: size * 0.36 }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
