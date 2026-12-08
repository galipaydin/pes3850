"use client";

import React, { useState } from "react";
import { FileSpreadsheet, Lock, Mail, ArrowRight, ShieldCheck, Database, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface LoginViewProps {
  onLoginSuccess: (user: { id: string; email: string; display_name: string; font_family?: string; theme?: string }) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [email, setEmail] = useState("coach@club.com");
  const [password, setPassword] = useState("password123");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to sign in");
      }

      onLoginSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemoLogin = async () => {
    setEmail("coach@club.com");
    setPassword("password123");
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "coach@club.com", password: "password123" }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to sign in");

      onLoginSuccess(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen flex flex-col md:flex-row bg-muted/20">
      {/* Left Panel: PES 3850 Sports Science Overview */}
      <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-emerald-800 via-emerald-900 to-zinc-950 p-12 text-white flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-10 right-10 w-64 h-64 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Logo */}
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-xl border border-white/20">
            <FileSpreadsheet className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">PES 3850</h1>
            <p className="text-xs text-emerald-200/80">Applied Sports Analytics & Injury Risk Modeling</p>
          </div>
        </div>

        {/* Middle Feature Highlights */}
        <div className="space-y-6 max-w-md my-auto">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-medium border border-emerald-500/30">
            <Database className="w-3.5 h-3.5" />
            <span>FastAPI + Scikit-Learn Local Analytics Engine</span>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight leading-tight">
            Honest & Reliable Athletic Risk Modeling.
          </h2>

          <p className="text-sm text-emerald-100/80 leading-relaxed">
            Analyze GPS workloads, daily wellness questionnaires, and predict injury risks without writing code. Enforce 5 rigorous guardrails to prevent misleading accuracy and data leakage.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-center space-x-3 text-xs text-emerald-100/90">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Athlete Group Splitting (prevents identity memorization)</span>
            </div>
            <div className="flex items-center space-x-3 text-xs text-emerald-100/90">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Majority Class Dummy Baseline comparison</span>
            </div>
            <div className="flex items-center space-x-3 text-xs text-emerald-100/90">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Target leakage audit & rare outcome (PR-AUC) guardrails</span>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-xs text-emerald-200/60 flex items-center justify-between border-t border-white/10 pt-4">
          <span>PES 3850 • Kinesiology & Sport Science</span>
          <span className="flex items-center">
            <ShieldCheck className="w-4 h-4 mr-1 text-emerald-400" /> Local Secure Environment
          </span>
        </div>
      </div>

      {/* Right Panel: Sign In Form */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12 bg-background">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center md:text-left">
            <div className="inline-flex md:hidden items-center justify-center p-2 bg-emerald-100 dark:bg-emerald-950/50 rounded-lg text-emerald-600 mb-2">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Sign In</h2>
            <p className="text-xs text-muted-foreground">
              Sign in to access athlete datasets and predictive modeling tools.
            </p>
          </div>

          {error && (
            <div className="p-3 text-xs text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-md">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-medium">
                Email Address
              </Label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="coach@club.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-9 h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-medium">
                Password
              </Label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pl-9 h-9 text-xs"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
            >
              {isLoading ? "Signing in..." : "Sign In"}
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or Quick Demo Access</span>
            </div>
          </div>

          {/* Quick Demo Login */}
          <Button
            type="button"
            variant="outline"
            onClick={handleQuickDemoLogin}
            disabled={isLoading}
            className="w-full h-9 text-xs border-dashed border-emerald-600/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 font-medium"
          >
            <ShieldCheck className="w-4 h-4 mr-1.5 text-emerald-600" />
            Sign in as Coach (coach@club.com)
          </Button>

          <div className="p-3 bg-muted/50 rounded-lg border border-border text-[11px] text-muted-foreground space-y-1">
            <p className="font-semibold text-foreground">Default Credentials:</p>
            <p>Email: <code className="font-mono text-foreground font-medium">coach@club.com</code></p>
            <p>Password: <code className="font-mono text-foreground font-medium">password123</code></p>
          </div>
        </div>
      </div>
    </div>
  );
}
