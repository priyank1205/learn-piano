/** Shared line icons use a 24-unit grid and inherit the label's colour. */
const glyphs = {
  bookmark: <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" />,
  song: (
    <>
      <path d="M9 17V5l12-2v12M9 9l12-2" />
      <ellipse cx="6" cy="17.5" rx="3" ry="2.5" />
      <ellipse cx="18" cy="15.5" rx="3" ry="2.5" />
    </>
  ),
  moon: (
    <>
      <path d="M20.6 14.2A9 9 0 0 1 9.8 3.4a9 9 0 1 0 10.8 10.8Z" />
      <path d="M17 2v6m-3-3h6M21 9v2m-1-1h2" />
    </>
  ),
  piano: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M8.5 14v6M15.5 14v6" />
      <path
        d="M7.2 4h2.6v9.8H7.2zm7 0h2.6v9.8h-2.6z"
        fill="currentColor"
        strokeWidth=".6"
      />
    </>
  ),
  waveform: <path d="M2 10v4m4-8v12m4-15v18m4-13v8m4-11v14m4-9v4" />,
  progress: <path d="M4 20V13M10 20V8M16 20V11M22 20V4" strokeWidth="2.5" />,
  journey: (
    <>
      <circle cx="5" cy="18" r="2.6" />
      <circle cx="19" cy="6" r="2.6" />
      <path d="M7.6 18H17a3 3 0 1 0 0-6H7a3 3 0 1 1 0-6h9.4" />
    </>
  ),
  sound: (
    <>
      <path d="M11 4 5.8 8H3v8h2.8l5.2 4zM15 8a5.7 5.7 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
    </>
  ),
  mute: <path d="M11 4 5.8 8H3v8h2.8l5.2 4zM16 9l6 6m0-6-6 6" />,
  settings: (
    <>
      <path d="m10 2-.65 2.55-2.5 1.4L4.3 5.3l-2 3.44L4.2 10.6v2.8l-1.9 1.86 2 3.44 2.55-.65 2.5 1.4L10 22h4l.65-2.55 2.5-1.4 2.55.65 2-3.44-1.9-1.86v-2.8l1.9-1.86-2-3.44-2.55.65-2.5-1.4L14 2z" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  sliders: (
    <>
      <path d="M3 7h4m5 0h9M3 17h9m5 0h4" />
      <circle cx="9.5" cy="7" r="2.5" />
      <circle cx="14.5" cy="17" r="2.5" />
    </>
  ),
  cable: <path d="M9 8V3m6 5V3M5 8h14M6.5 8v3.5a5.5 5.5 0 0 0 11 0V8M12 17v4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.7V12l3.6 2" />
    </>
  ),
  repeat: <path d="M20 10a8.3 8.3 0 1 0-.6 6M20 4v6h-6" />,
  sparkle: (
    <path d="M10 4c.7 6.1 2.9 8.3 8 9-5.1.7-7.3 2.9-8 9-.7-6.1-2.9-8.3-8-9 5.1-.7 7.3-2.9 8-9ZM19 2v6m-3-3h6" />
  ),
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3" />,
  play: (
    <path d="M6 4.5v15a1 1 0 0 0 1.5.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5a1 1 0 0 0-1.5.85Z" />
  ),
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  next: <path d="m9 6 6 6-6 6" />,
  previous: <path d="m15 6-6 6 6 6" />,
  close: <path d="m6 6 12 12m0-12L6 18" />,
  metronome: <path d="M11 3h3l5.5 18h-15L10 3zm-4.8 13h11.5M12 16l8-12m-4 2 4 2" />,
  ear: (
    <path d="M5 9a7 7 0 0 1 14 0c0 5-4.6 6.2-5.6 9.1C12.6 20.5 11.4 22 9 22a4 4 0 0 1-4-4m3.5-7V9a3.5 3.5 0 1 1 7 0M8.5 11a2.5 2.5 0 1 1 1 4.8" />
  ),
  check: <path d="m4.5 12.5 5 5 10-11" />,
};

export type IconName = keyof typeof glyphs;

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[name]}
    </svg>
  );
}
