import { useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isAvailableLicensingDate } from "@/lib/licensing-follow-up";

export function LicensingDatePicker({ value, onChange, label = "Choose a licensing follow-up date" }: { value: string | null; onChange: (value: string | null) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseISO(value) : undefined;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" aria-label={label} className="justify-start gap-2">
            <CalendarIcon size={16} />{selected ? format(selected, "MMM d, yyyy") : "Pick a date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0 pointer-events-auto">
          <Calendar mode="single" selected={selected} defaultMonth={selected} disabled={(date) => !isAvailableLicensingDate(date)} onSelect={(date) => { onChange(date ? format(date, "yyyy-MM-dd") : null); setOpen(false); }} className="pointer-events-auto p-3" />
        </PopoverContent>
      </Popover>
      {value && <Button type="button" variant="ghost" onClick={() => onChange(null)}>Clear date</Button>}
    </div>
  );
}