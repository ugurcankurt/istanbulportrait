"use client";

import { AlertTriangle, Check, Copy, Home, RefreshCw } from "lucide-react";
import { useLocale } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/routing";

interface ErrorContentProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const ERROR_COPY_BY_LOCALE: Record<
  string,
  {
    title: string;
    description: string;
    retry: string;
    home: string;
    copyId: string;
    copied: string;
    support: string;
  }
> = {
  en: {
    title: "This page could not be loaded",
    description:
      "A temporary error interrupted loading this page. Try reloading now, or return home if the issue persists.",
    retry: "Try Again",
    home: "Return Home",
    copyId: "Copy reference",
    copied: "Copied",
    support: "Contact support",
  },
  de: {
    title: "Diese Seite konnte nicht geladen werden",
    description:
      "Ein vorübergehender Fehler hat das Laden unterbrochen. Versuchen Sie es erneut oder kehren Sie zur Startseite zurück.",
    retry: "Erneut versuchen",
    home: "Zur Startseite",
    copyId: "Referenz kopieren",
    copied: "Kopiert",
    support: "Support kontaktieren",
  },
  fr: {
    title: "Impossible de charger cette page",
    description:
      "Une erreur temporaire a interrompu le chargement. Réessayez maintenant ou revenez à l'accueil.",
    retry: "Réessayer",
    home: "Retour à l'accueil",
    copyId: "Copier la référence",
    copied: "Copié",
    support: "Contacter le support",
  },
  es: {
    title: "No se pudo cargar esta página",
    description:
      "Un error temporal interrumpió la carga. Inténtalo de nuevo o vuelve al inicio.",
    retry: "Reintentar",
    home: "Volver al inicio",
    copyId: "Copiar referencia",
    copied: "Copiado",
    support: "Contactar soporte",
  },
  ru: {
    title: "Не удалось загрузить страницу",
    description:
      "Временная ошибка прервала загрузку. Попробуйте обновить страницу или вернитесь на главную.",
    retry: "Повторить",
    home: "На главную",
    copyId: "Скопировать код",
    copied: "Скопировано",
    support: "Связаться с поддержкой",
  },
  ro: {
    title: "Această pagină nu a putut fi încărcată",
    description:
      "O eroare temporară a întrerupt încărcarea. Încearcă din nou sau revino la pagina principală.",
    retry: "Încearcă din nou",
    home: "Înapoi acasă",
    copyId: "Copiază referința",
    copied: "Copiat",
    support: "Contactează suportul",
  },
};

export function ErrorContent({ error, reset }: ErrorContentProps) {
  const locale = useLocale();
  const copy = ERROR_COPY_BY_LOCALE[locale] || ERROR_COPY_BY_LOCALE.en;
  const [copied, setCopied] = useState(false);

  const showDetails =
    Boolean(error.digest) || process.env.NODE_ENV === "development";

  const handleCopyDigest = async () => {
    if (!error.digest || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(error.digest);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      role="alert"
      className="container flex items-center justify-center min-h-[80vh] px-4 py-12"
    >
      <Card className="w-full max-w-md rounded-2xl border-border/70 bg-card shadow-[var(--shadow-md)]">
        <CardHeader className="text-center space-y-4 pb-2">
          <div className="mx-auto w-14 h-14 bg-destructive/10 rounded-full flex items-center justify-center">
            <AlertTriangle
              className="w-7 h-7 text-destructive"
              aria-hidden="true"
            />
          </div>
          <CardTitle className="text-2xl sm:text-3xl font-serif font-normal text-foreground tracking-tight">
            {copy.title}
          </CardTitle>
          <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
            {copy.description}
          </p>
        </CardHeader>

        {showDetails && (
          <CardContent className="text-center pb-4">
            <div className="bg-muted/50 rounded-lg p-3 text-xs font-mono text-muted-foreground break-all space-y-2">
              {error.digest && (
                <div className="flex items-center justify-center gap-2">
                  <span>ID: {error.digest}</span>
                  <button
                    type="button"
                    onClick={handleCopyDigest}
                    className="inline-flex items-center gap-1 text-foreground hover:text-primary transition-colors"
                    aria-label={copy.copyId}
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span className="font-sans text-[11px]">
                      {copied ? copy.copied : copy.copyId}
                    </span>
                  </button>
                </div>
              )}
              {process.env.NODE_ENV === "development" && error.message && (
                <p className="text-destructive">{error.message}</p>
              )}
            </div>
          </CardContent>
        )}

        <CardFooter className="flex flex-col gap-3 pt-2">
          <div className="flex flex-col sm:flex-row gap-3 w-full justify-center">
            <Button
              onClick={reset}
              className="w-full sm:w-auto h-11 rounded-full gap-2 px-6"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              {copy.retry}
            </Button>
            <Button
              nativeButton={false}
              variant="outline"
              render={<Link href="/" />}
              className="w-full sm:w-auto h-11 rounded-full gap-2 px-6"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              {copy.home}
            </Button>
          </div>
          <Link
            href="/contact"
            className="text-xs text-muted-foreground hover:text-primary underline underline-offset-4 py-1"
          >
            {copy.support}
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
