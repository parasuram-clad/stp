"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "./utils";
import { buttonVariants } from "./button";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-row gap-8 items-start relative",
        month: "flex flex-col gap-6",
        caption: "flex justify-center pt-2 relative items-center w-full min-h-[40px]",
        caption_label: "text-sm font-bold text-slate-800 tracking-tight",
        nav: "flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          "size-9 bg-white p-0 border-slate-200 hover:bg-slate-50 rounded-full transition-all shadow-sm absolute top-2 z-10",
        ),
        nav_button_previous: "-left-2",
        nav_button_next: "-right-2",
        table: "w-full border-collapse select-none",
        head_row: "flex mb-3",
        head_cell:
          "text-slate-400 w-9 font-semibold text-[0.75rem] uppercase tracking-wider text-center",
        row: "flex w-full mt-1.5",
        cell: cn(
          "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
          props.mode === "range"
            ? "[&:has(.day-range-start)]:bg-slate-100 [&:has(.day-range-start)]:rounded-l-full [&:has(.day-range-end)]:bg-slate-100 [&:has(.day-range-end)]:rounded-r-full [&:has(.day-range-middle)]:bg-slate-100"
            : ""
        ),
        day: cn(
          buttonVariants({ variant: "ghost" }),
          "size-9 p-0 font-medium hover:bg-slate-100 transition-all rounded-full aria-selected:opacity-100",
        ),
        day_range_start:
          "day-range-start bg-slate-900! text-white! hover:bg-slate-900! hover:text-white! rounded-full! z-30 relative",
        day_range_end:
          "day-range-end bg-slate-900! text-white! hover:bg-slate-900! hover:text-white! rounded-full! z-30 relative",
        day_selected:
          "bg-slate-900 text-white hover:bg-slate-900 hover:text-white focus:bg-slate-900 focus:text-white rounded-full shadow-lg",
        day_today: "bg-slate-50 text-slate-900 ring-1 ring-slate-200",
        day_outside:
          "day-outside text-slate-300 aria-selected:text-slate-200",
        day_disabled: "text-slate-200 opacity-50",
        day_range_middle:
          "aria-selected:bg-slate-100! aria-selected:text-slate-900! bg-slate-100! text-slate-900 rounded-none! z-10",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ className, ...props }) => (
          <ChevronLeft className={cn("size-4", className)} {...props} />
        ),
        IconRight: ({ className, ...props }) => (
          <ChevronRight className={cn("size-4", className)} {...props} />
        ),
      }}
      {...props}
    />
  );
}

export { Calendar };
