"use client";

import React, { useState, useEffect } from "react";
import {
  Moon,
  Sun,
  Laptop,
  Save,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  User,
  Sliders,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SettingsViewProps {
  currentUser?: { display_name: string; email: string; font_family?: string; theme?: string };
  onUserUpdated?: (user: { display_name: string; font_family?: string; theme?: string }) => void;
}

export function SettingsView({
  currentUser,
  onUserUpdated,
}: SettingsViewProps) {
  // Settings state
  const [theme, setTheme] = useState<string>(currentUser?.theme || "system");
  const [fontFamily, setFontFamily] = useState<string>(currentUser?.font_family || "inter");

  // Profile state
  const [displayName, setDisplayName] = useState<string>(currentUser?.display_name || "Can Aydın");
  const [email] = useState<string>(currentUser?.email || "coach@club.com");
  const [newPassword, setNewPassword] = useState<string>("");

  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Load existing settings
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setTheme(data.user.theme || "system");
          setFontFamily(data.user.font_family || "inter");
          setDisplayName(data.user.display_name || "");
        }
      })
      .catch((err) => console.error(err));
  }, []);

  // Theme application
  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    const root = document.documentElement;
    if (newTheme === "dark") {
      root.classList.add("dark");
    } else if (newTheme === "light") {
      root.classList.remove("dark");
    } else {
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    }
  };

  const handleFontChange = (font: string) => {
    setFontFamily(font);
    document.body.style.fontFamily =
      font === "roboto"
        ? "'Roboto', sans-serif"
        : font === "system"
        ? "system-ui, -apple-system, sans-serif"
        : "'Inter', sans-serif";
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          font_family: fontFamily,
          theme,
          new_password: newPassword.trim() ? newPassword.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");

      setStatusMessage({ type: "success", text: "Settings saved successfully." });
      setNewPassword("");
      if (onUserUpdated) onUserUpdated({ display_name: displayName, font_family: fontFamily, theme });
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "An error occurred while saving.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-muted/10 p-6 space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Settings & Preferences
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Manage coach profile, password, appearance themes, and font family.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center space-x-2 border ${
            statusMessage.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList className="bg-muted p-1">
          <TabsTrigger value="profile" className="text-xs">
            <User className="w-3.5 h-3.5 mr-1.5" />
            Profile Management
          </TabsTrigger>
          <TabsTrigger value="appearance" className="text-xs">
            <Sliders className="w-3.5 h-3.5 mr-1.5" />
            Appearance
          </TabsTrigger>
        </TabsList>

        {/* 1. Profile Tab */}
        <TabsContent value="profile" className="space-y-4">
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Coach Profile</CardTitle>
              <CardDescription className="text-xs">
                Update your display name and login credentials.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label htmlFor="display_name" className="text-xs font-medium">
                    Display Name
                  </Label>
                  <Input
                    id="display_name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="h-8 text-xs"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-medium">
                    Email Address (Read-only)
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    disabled
                    className="h-8 text-xs bg-muted text-muted-foreground"
                  />
                </div>

                <div className="space-y-1.5 pt-2 border-t border-border">
                  <Label htmlFor="new_password" className="text-xs font-medium flex items-center">
                    <KeyRound className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                    New Password (Leave blank to keep unchanged)
                  </Label>
                  <Input
                    id="new_password"
                    type="password"
                    placeholder="At least 6 characters..."
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSaving}
                  size="sm"
                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {isSaving ? "Saving..." : "Update Profile"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Appearance Tab */}
        <TabsContent value="appearance" className="space-y-4">
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Theme Mode</CardTitle>
              <CardDescription className="text-xs">
                Choose between Light, Dark, or System theme.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3 max-w-md">
                <button
                  type="button"
                  onClick={() => handleThemeChange("light")}
                  className={`p-3 rounded-lg border text-xs flex flex-col items-center space-y-1.5 transition-all ${
                    theme === "light"
                      ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 font-semibold text-emerald-800 dark:text-emerald-300"
                      : "border-border hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>Light</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange("dark")}
                  className={`p-3 rounded-lg border text-xs flex flex-col items-center space-y-1.5 transition-all ${
                    theme === "dark"
                      ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 font-semibold text-emerald-800 dark:text-emerald-300"
                      : "border-border hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>Dark</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleThemeChange("system")}
                  className={`p-3 rounded-lg border text-xs flex flex-col items-center space-y-1.5 transition-all ${
                    theme === "system"
                      ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 font-semibold text-emerald-800 dark:text-emerald-300"
                      : "border-border hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <Laptop className="w-4 h-4" />
                  <span>System</span>
                </button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center space-x-2">
                <Type className="w-4 h-4 text-emerald-600" />
                <span>Typography (Font Family)</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Select the font family used throughout the user interface.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-3 max-w-md">
                {["inter", "roboto", "system"].map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => handleFontChange(font)}
                    className={`p-3 rounded-lg border text-xs flex flex-col items-center space-y-1 transition-all capitalize ${
                      fontFamily === font
                        ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 font-semibold text-emerald-800 dark:text-emerald-300"
                        : "border-border hover:bg-muted text-muted-foreground"
                    }`}
                  >
                    <span>{font}</span>
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <Button
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  size="sm"
                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {isSaving ? "Saving..." : "Save Appearance Preferences"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
