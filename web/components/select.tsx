"use client";

import * as RadixSelect from "@radix-ui/react-select";

export type SelectOption = { value: string; label: string };

export function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label: string;
}) {
  return (
    <RadixSelect.Root value={value} onValueChange={onChange}>
      <RadixSelect.Trigger
        aria-label={label}
        className="press inline-flex min-w-72 items-center justify-between gap-3 rounded-control border border-line-strong bg-surface px-3 py-2 text-left text-sm text-fg hover:border-line-strong"
      >
        <RadixSelect.Value />
        <RadixSelect.Icon className="text-subtle">▾</RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={6}
          className="menu-content z-50 max-h-80 min-w-[var(--radix-select-trigger-width)] overflow-hidden overscroll-contain rounded-card border border-line bg-raised shadow-xl"
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((o) => (
              <RadixSelect.Item
                key={o.value}
                value={o.value}
                className="flex cursor-pointer select-none items-center justify-between gap-4 rounded-control px-3 py-2 text-sm text-fg outline-none data-[highlighted]:bg-white/10 data-[state=checked]:text-accent"
              >
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator aria-hidden>✓</RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
