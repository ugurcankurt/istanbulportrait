"use client";

import { format, isValid, parseISO, startOfToday } from "date-fns";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useDateFnsLocale } from "@/hooks/use-date-fns-locale";
import { cn } from "@/lib/utils";

interface TravelDatePickerProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  placeholder: string;
  ariaLabel?: string;
  clearLabel?: string;
  disabled?: boolean;
  defaultOpen?: boolean;
  className?: string;
}

export function TravelDatePicker({
  id,
  value,
  onChange,
  placeholder,
  ariaLabel,
  clearLabel = "Clear date",
  disabled = false,
  defaultOpen = false,
  className,
}: TravelDatePickerProps) {
  const dateFnsLocale = useDateFnsLocale();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (defaultOpen && !value && !disabled) {
      setOpen(true);
    }
  }, [defaultOpen, value, disabled]);

  const selectedDate = useMemo(() => {
    if (!value) return undefined;
    const parsed = parseISO(value);
    return isValid(parsed) ? parsed : undefined;
  }, [value]);

  const formattedLabel = useMemo(() => {
    if (!selectedDate) return null;
    try {
      return format(selectedDate, "PP", { locale: dateFnsLocale });
    } catch {
      return value;
    }
  }, [selectedDate, dateFnsLocale, value]);

  return (
    <div className="relative w-full">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              disabled={disabled}
              aria-label={ariaLabel || placeholder}
              className={cn(
                "w-full h-11 justify-start rounded-lg border-input bg-background px-3.5 text-left font-normal shadow-[var(--shadow-sm)] hover:bg-background/90 dark:bg-card/60 dark:hover:bg-card/80",
                selectedDate
                  ? "text-foreground font-medium pr-9"
                  : "text-muted-foreground",
                className,
              )}
            />
          }
        >
          <CalendarIcon
            aria-hidden="true"
            className="w-4 h-4 mr-2.5 shrink-0 text-muted-foreground"
          />
          <span className="truncate">{formattedLabel || placeholder}</span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          positionerClassName="z-50"
          className="w-auto p-2.5 rounded-2xl"
        >
          <Calendar
            mode="single"
            locale={dateFnsLocale}
            selected={selectedDate}
            disabled={{ before: startOfToday() }}
            onSelect={(date) => {
              if (date) {
                onChange(format(date, "yyyy-MM-dd"));
                setOpen(false);
              }
            }}
          />
        </PopoverContent>
      </Popover>

      {selectedDate && !disabled && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={clearLabel}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
