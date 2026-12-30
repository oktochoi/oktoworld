"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type FieldProps = {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
} & Omit<React.ComponentProps<"input">, "id" | "value" | "onChange">;

export function Field({ id, label, onValueChange, ...props }: FieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        required
        onChange={(event) => onValueChange(event.target.value)}
        {...props}
      />
    </div>
  );
}

export function PasswordField({
  id,
  label,
  onValueChange,
  ...props
}: FieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          required
          type={visible ? "text" : "password"}
          onChange={(event) => onValueChange(event.target.value)}
          {...props}
          className="pr-16"
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={`${label} 표시`}
          onClick={() => setVisible((current) => !current)}
          className="absolute right-0.5 top-0.5 h-11 min-w-14 rounded-control px-3 text-sm font-semibold text-blue"
        >
          {visible ? "숨김" : "표시"}
        </button>
      </div>
    </div>
  );
}

export function FormError({ id, message }: { id: string; message: string | null }) {
  return (
    <p id={id} role="alert" className="font-medium text-destructive empty:hidden">
      {message}
    </p>
  );
}

export function AuthHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="text-[28px] font-extrabold leading-tight">{title}</h1>
      {description && (
        <p className="mt-2 text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
