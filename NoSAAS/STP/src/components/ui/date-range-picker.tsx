"use client"

import { Button } from "./button"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "./popover"
import { cn } from "../../lib/utils"
import { Calendar } from "./calendar"
import { addDays, format } from "date-fns"
import { CalendarIcon, X } from "lucide-react"
import * as React from "react"
import { type DateRange } from "react-day-picker"

interface DateRangePickerProps extends React.HTMLAttributes<HTMLDivElement> {
    date: DateRange | undefined;
    onDateChange: (date: DateRange | undefined) => void;
}

export default function DateRangePicker({
    className,
    date,
    onDateChange,
}: DateRangePickerProps) {

    return (
        <div className={cn("grid gap-2", className)}>
            <Popover>
                <PopoverTrigger asChild>
                    <Button
                        id="date"
                        variant="outline"
                        className={cn(
                            "w-full h-10 justify-start text-left font-semibold bg-white border-slate-100 shadow-sm hover:bg-slate-50/80 transition-all rounded-lg text-slate-700 px-3",
                            !date && "text-slate-400"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <div className="flex items-center gap-1 overflow-hidden">
                            {date?.from ? (
                                <>
                                    <span className="text-[13px]">{format(date.from, "MMM dd, yyyy")}</span>
                                    {date.to ? (
                                        <>
                                            <span className="text-slate-300">—</span>
                                            <span className="text-[13px]">
                                                {format(date.from, "yyyy") === format(date.to, "yyyy")
                                                    ? format(date.to, "MMM dd")
                                                    : format(date.to, "MMM dd, yyyy")}
                                            </span>
                                        </>
                                    ) : (
                                        <span className="text-slate-300 text-[13px]">— Pick end</span>
                                    )}
                                </>
                            ) : (
                                <span className="text-slate-400 text-[13px] font-medium">Select Date Range</span>
                            )}
                        </div>
                        {date && (
                            <div
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDateChange(undefined);
                                }}
                                className="ml-auto p-1 hover:bg-slate-100 rounded-md transition-colors group/clear"
                            >
                                <X className="h-3 w-3 text-slate-400 group-hover/clear:text-red-500" />
                            </div>
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                        mode="range"
                        defaultMonth={date?.from}
                        selected={date}
                        onSelect={onDateChange}
                        numberOfMonths={2}
                    />
                    {date && (
                        <div className="p-3 border-t border-slate-100 bg-slate-50/50 flex justify-end">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onDateChange(undefined)}
                                className="text-xs h-8 text-slate-500 hover:text-red-600 hover:bg-red-50 font-semibold"
                            >
                                Clear Selection
                            </Button>
                        </div>
                    )}
                </PopoverContent>
            </Popover>
        </div>
    )
}