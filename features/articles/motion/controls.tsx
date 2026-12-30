"use client";

import { cn } from "@/lib/utils";

export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 accent-blue"
      />
      {label}
    </label>
  );
}

/** 여럿 중 하나를 고르는 단추 묶음. */
export function Choice<Id extends string>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: readonly { id: Id; label: string }[];
  value: Id;
  disabled?: boolean;
  onChange: (id: Id) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(({ id, label: name }) => (
        <button
          key={id}
          type="button"
          disabled={disabled}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "min-h-11 rounded-control border border-ink px-3.5 font-semibold disabled:opacity-50",
            value === id && "bg-ink text-paper",
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
