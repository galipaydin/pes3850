"use client";

import React from "react";
import {
  FileSpreadsheet,
  FolderOpen,
  ShieldAlert,
  Settings,
  LogOut,
  Database,
  Upload,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type NavView = "data" | "spreadsheet" | "analysis" | "settings";

interface SidebarProps {
  currentView: NavView;
  onViewChange: (view: NavView) => void;
  user: { display_name: string; email: string; theme?: string } | null;
  onLogout: () => void;
  onQuickUpload: () => void;
  fileCount: number;
}

export function Sidebar({
  currentView,
  onViewChange,
  user,
  onLogout,
  onQuickUpload,
  fileCount,
}: SidebarProps) {
  const navItems = [
    {
      id: "data" as NavView,
      label: "Data Management",
      description: "Upload & manage files",
      icon: FolderOpen,
      badge: fileCount > 0 ? `${fileCount}` : undefined,
    },
    {
      id: "spreadsheet" as NavView,
      label: "Spreadsheet Viewer",
      description: "Grid view & cell editing",
      icon: FileSpreadsheet,
    },
    {
      id: "analysis" as NavView,
      label: "Sports Analytics (EDA/ML)",
      description: "Data profiling & risk prediction",
      icon: ShieldAlert,
    },
    {
      id: "settings" as NavView,
      label: "Settings",
      description: "Profile & appearance",
      icon: Settings,
    },
  ];

  return (
    <aside className="w-64 h-screen bg-card border-r border-border flex flex-col justify-between select-none shrink-0 z-30">
      {/* Logo & Başlık */}
      <div className="flex flex-col">
        <div className="h-14 px-4 flex items-center justify-between border-b border-border">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-emerald-600 rounded-lg text-white shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight text-foreground block">
                PES 3850 Platform
              </span>
              <span className="text-[10px] text-muted-foreground block -mt-0.5">
                Sports Analytics & Risk
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1" title="FastAPI Engine (8000) Active">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <Database className="w-3.5 h-3.5 text-muted-foreground" />
          </div>
        </div>

        {/* Upload New Dataset */}
        <div className="p-3">
          <Button
            onClick={onQuickUpload}
            className="w-full h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium justify-center shadow-xs"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            Upload New Dataset
          </Button>
        </div>

        {/* Menu Items */}
        <div className="px-2 space-y-1 mt-1">
          <div className="px-2 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Navigation
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewChange(item.id)}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors group text-left",
                  isActive
                    ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-colors",
                      isActive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <div className="truncate">
                    <p className="truncate leading-none">{item.label}</p>
                    <p className="text-[10px] text-muted-foreground font-normal truncate mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>

                {item.badge ? (
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full font-mono",
                      isActive
                        ? "bg-emerald-600 text-white"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {item.badge}
                  </span>
                ) : (
                  isActive && <ChevronRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Alt Profil & Çıkış */}
      <div className="p-3 border-t border-border bg-muted/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-xs shrink-0">
              {user?.display_name ? user.display_name.slice(0, 2).toUpperCase() : "CA"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground truncate">
                {user?.display_name || "Can Aydın"}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.email || "coach@club.com"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
