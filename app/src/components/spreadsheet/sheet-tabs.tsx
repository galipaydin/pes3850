"use client";

import React, { useRef } from "react";
import { SheetMeta } from "@/lib/types";
import { ChevronLeft, ChevronRight, Plus, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SheetTabsProps {
  sheets: SheetMeta[];
  activeSheetId: string;
  onSelectSheet: (sheetId: string) => void;
  onAddSheet?: () => void;
}

export function SheetTabs({
  sheets,
  activeSheetId,
  onSelectSheet,
  onAddSheet,
}: SheetTabsProps) {
  const tabsContainerRef = useRef<HTMLDivElement>(null);

  const scrollTabs = (direction: "left" | "right") => {
    if (tabsContainerRef.current) {
      const offset = direction === "left" ? -150 : 150;
      tabsContainerRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  return (
    <div className="flex items-center h-8 bg-muted/60 border-t border-border px-2 select-none text-xs">
      {/* Scroll controls */}
      <div className="flex items-center mr-1 text-muted-foreground">
        <button
          type="button"
          onClick={() => scrollTabs("left")}
          className="p-1 hover:bg-muted hover:text-foreground rounded transition-colors"
          title="Scroll tabs left"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => scrollTabs("right")}
          className="p-1 hover:bg-muted hover:text-foreground rounded transition-colors"
          title="Scroll tabs right"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Sheet Tabs List */}
      <div
        ref={tabsContainerRef}
        className="flex items-center space-x-1 overflow-x-auto no-scrollbar scroll-smooth flex-1 max-w-full"
      >
        {sheets.map((sheet) => {
          const isActive = sheet.id === activeSheetId;
          return (
            <button
              key={sheet.id}
              type="button"
              onClick={() => onSelectSheet(sheet.id)}
              className={cn(
                "group relative flex items-center space-x-1.5 px-3 py-1 text-xs rounded-t border transition-all whitespace-nowrap",
                isActive
                  ? "bg-background text-foreground font-medium border-border border-b-background shadow-xs -mb-[1px]"
                  : "bg-muted/40 text-muted-foreground border-transparent hover:bg-background/80 hover:text-foreground"
              )}
            >
              <Table2
                className={cn(
                  "w-3.5 h-3.5",
                  isActive ? "text-emerald-600" : "text-muted-foreground group-hover:text-foreground"
                )}
              />
              <span className="truncate max-w-[140px]">{sheet.sheet_name}</span>
              <span
                className={cn(
                  "text-[10px] px-1 rounded-full",
                  isActive ? "bg-muted text-foreground" : "text-muted-foreground"
                )}
              >
                {sheet.row_count}
              </span>
              {isActive && (
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-emerald-600 rounded-t" />
              )}
            </button>
          );
        })}

        {onAddSheet && (
          <button
            type="button"
            onClick={onAddSheet}
            className="flex items-center justify-center p-1 text-muted-foreground hover:text-foreground hover:bg-background/80 rounded transition-colors ml-1"
            title="Add new sheet"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

