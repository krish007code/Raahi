import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

const labelCls =
  "block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft";

const controlCls =
  "mt-2 w-full min-w-0 max-w-full box-border rounded-full border border-line bg-paper/70 backdrop-blur-md px-5 py-3.5 text-base text-ink " +
  "placeholder:text-ink-soft/50 transition-colors focus:border-ink focus:outline-none";

export function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoCapitalize="words"
        autoComplete="off"
        className={controlCls}
      />
    </label>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        // No min/max: the browser would block the whole form on an out-of-range
        // age. App.parseAge() validates 1-120 and ignores anything else.
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className={controlCls}
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: (string | { value: string; label: string })[];
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(controlCls, "appearance-none pr-11")}
        >
          {options.map((o) => {
            const value = typeof o === "string" ? o : o.value;
            const label = typeof o === "string" ? o : o.label;
            return (
              <option key={value} value={value}>
                {label}
              </option>
            );
          })}
        </select>
        <svg
          className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden
        >
          <path
            d="M6 8l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </label>
  );
}

export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className={labelCls}>{label}</span>
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // iOS Safari gives time inputs an intrinsic min-width and ignores
        // w-full without an appearance reset, so the pill overflowed the
        // screen edge on mobile. appearance-none + min-w-0 fixes the width;
        // tapping still opens the native time picker.
        className={cn(controlCls, "font-display tnum appearance-none")}
      />
    </label>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 [&>*]:min-w-0 sm:grid-cols-2">
      {children}
    </div>
  );
}
