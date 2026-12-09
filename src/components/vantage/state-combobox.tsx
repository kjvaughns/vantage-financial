import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { US_STATE_OPTIONS } from "@/lib/us-states";

/**
 * Searchable state picker. Stores the two-letter abbreviation.
 *
 * `size="sm"` matches the compact portal toolbar controls; the default fits
 * full-width form fields. Pass `allLabel` to offer a clearing option.
 */
export function StateCombobox({
  value,
  onChange,
  placeholder = "Select your state",
  allLabel,
  invalid,
  size = "md",
  className,
  ariaLabel,
}: {
  value: string;
  onChange: (abbr: string) => void;
  placeholder?: string;
  allLabel?: string;
  invalid?: boolean;
  size?: "md" | "sm";
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = US_STATE_OPTIONS.find((s) => s.abbr === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          aria-label={ariaLabel}
          className={cn(
            size === "sm"
              ? "p-focus flex h-9 w-full items-center justify-between rounded-[10px] border px-3 text-[14px] transition [background:var(--vantage-input-bg)] [border-color:var(--p-border)] [color:var(--p-text)]"
              : "vantage-input flex items-center justify-between text-left",
            invalid && "border-red-500/60",
            className,
          )}
        >
          <span className={cn("truncate", !selected && "text-vantage-faint")}>
            {selected ? selected.name : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-vantage-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn("z-[120] p-0", size === "sm" ? "w-[260px]" : "w-[--radix-popover-trigger-width]")}
        style={{
          background: "var(--p-panel, #141416)",
          borderColor: "var(--p-border, rgba(255,255,255,0.08))",
        }}
      >
        <Command>
          <CommandInput placeholder="Type a state or abbreviation…" />
          <CommandList className="max-h-72 overflow-y-auto">
            <CommandEmpty className="text-vantage-muted">No state found.</CommandEmpty>
            {allLabel && (
              <CommandGroup>
                <CommandItem
                  value={allLabel}
                  onSelect={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "h-4 w-4",
                      value ? "opacity-0" : "opacity-100 text-vantage-gold",
                    )}
                  />
                  <span>{allLabel}</span>
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup>
              {US_STATE_OPTIONS.map((s) => (
                <CommandItem
                  key={s.abbr}
                  value={`${s.name} ${s.abbr}`}
                  onSelect={() => {
                    onChange(s.abbr);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "h-4 w-4",
                      value === s.abbr ? "opacity-100 text-vantage-gold" : "opacity-0",
                    )}
                  />
                  <span>{s.name}</span>
                  <span className="ml-auto text-[12px] text-vantage-faint">{s.abbr}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
