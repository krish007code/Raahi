// Raahi — wheel-picker time input.
// Wraps KokonutUI WheelPicker, exposes a simple "HH:00" string interface
// matching the existing windowStart/windowEnd state in App.tsx.

import WheelPicker, {
  type WheelColumn,
} from "./kokonutui/wheel-picker";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** "08:00" → { hour: "8", period: "am" } */
function from24h(hhmm: string): Record<string, string> {
  const h = Number(hhmm.slice(0, 2));
  const period = h < 12 ? "am" : "pm";
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return { hour: String(hour12), period };
}

/** { hour: "8", period: "am" } → "08:00" */
function to24h(val: Record<string, string>): string {
  let h = Number(val.hour ?? 8);
  const period = val.period ?? "am";
  if (period === "am" && h === 12) h = 0;
  if (period === "pm" && h !== 12) h += 12;
  return `${String(h).padStart(2, "0")}:00`;
}

// ---------------------------------------------------------------------------
// Columns — hours 1-12, AM/PM only (no minutes; whole-hour granularity)
// ---------------------------------------------------------------------------

const COLUMNS: WheelColumn[] = [
  {
    id: "hour",
    label: "Hour",
    loop: true,
    className: "w-16",
    options: Array.from({ length: 12 }, (_, i) => ({
      value: String(i + 1),
      label: String(i + 1),
    })),
  },
  {
    id: "period",
    label: "AM or PM",
    className: "w-16",
    options: [
      { value: "am", label: "AM" },
      { value: "pm", label: "PM" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type Props = {
  label: string;
  /** 24-hour string "HH:00" */
  value: string;
  onChange: (hhmm: string) => void;
};

export default function TimePicker({ label, value, onChange }: Readonly<Props>) {
  const wheelValue = from24h(value);

  return (
    <div className="flex flex-col gap-2">
      <span className="block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft">
        {label}
      </span>
      <WheelPicker
        columns={COLUMNS}
        value={wheelValue}
        onValueChange={(v) => onChange(to24h(v))}
        label={label}
        className="border-line bg-paper/70 backdrop-blur-md"
      />
      {/* Plain readout below the wheel so the selected time is always clear */}
      <p className="text-center font-display text-sm text-ink-soft tnum">
        {value}
      </p>
    </div>
  );
}
