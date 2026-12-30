"use client";

import { CheckCircle2, Lock, Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useRouter } from "@/i18n/routing";
import { createClientSupabaseClient } from "@/lib/supabase/client";

export default function CustomerLoginPage() {
  const t = useTranslations("account.login");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const authErrorParam = searchParams.get("auth_error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(
    authErrorParam === "invalid_or_expired_link"
      ? "Your login or invite link has expired or is invalid. Enter your email below and click Forgot password to receive a fresh link."
      : null,
  );
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResetSent(false);

    const supabase = createClientSupabaseClient();

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
    } else {
      router.push("/account/dashboard");
      router.refresh();
    }
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      toast.info(
        t("emailPlaceholder")
          ? `Enter your email first (${t("emailPlaceholder")})`
          : "Please enter your email address first.",
      );
      const emailInput = document.getElementById("email");
      emailInput?.focus();
      return;
    }

    setResetLoading(true);
    setError(null);
    setResetSent(false);

    try {
      const supabase = createClientSupabaseClient();
      const redirectTo = `${window.location.origin}/api/auth/confirm?next=/${locale}/account/update-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        { redirectTo },
      );

      if (resetError) {
        setError(resetError.message);
      } else {
        setResetSent(true);
        toast.success("Password reset link sent! Please check your inbox.");
      }
    } catch {
      setError("Failed to send password reset email. Please try again.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background" />

      <Card className="w-full max-w-md relative z-10 border-border/50 bg-card/60 backdrop-blur-xl">
        <CardHeader className="space-y-3 text-center pb-6">
          <CardTitle className="text-2xl sm:text-3xl md:text-4xl font-serif font-normal text-foreground tracking-tight">
            {t("title")}
          </CardTitle>
          <CardDescription className="text-sm sm:text-base font-light leading-relaxed">
            {t("description")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <Alert
                variant="destructive"
                className="bg-destructive/10 border-destructive/20 text-destructive"
              >
                <AlertDescription className="font-medium text-sm">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            {resetSent && (
              <Alert className="bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription className="font-medium text-sm">
                  We sent a password reset link to{" "}
                  <strong>{email.trim()}</strong>. Check your inbox and spam
                  folder.
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2.5">
              <Label htmlFor="email">{t("email")}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={t("emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 bg-background/50"
                  required
                  disabled={loading || resetLoading}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("password")}</Label>
                <button
                  type="button"
                  disabled={loading || resetLoading}
                  className="text-xs text-primary hover:underline disabled:opacity-50"
                  onClick={handleForgotPassword}
                >
                  {resetLoading ? "Sending..." : t("forgotPassword")}
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t("passwordPlaceholder")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 bg-background/50"
                  required
                  disabled={loading || resetLoading}
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11"
              disabled={loading || resetLoading || !email || !password}
            >
              {loading ? (
                <>
                  <Spinner className="w-4 h-4 mr-2 animate-spin" />
                  {t("signingIn")}
                </>
              ) : (
                t("signIn")
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
