"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Star,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ReviewCopy {
  verifiedBadge: string;
  heading: string;
  subheading: string;
  ratingLabel: string;
  ratingLabels: Record<number, string>;
  nameLabel: string;
  nameHint: string;
  titleLabel: string;
  titlePlaceholder: string;
  commentLabel: string;
  commentPlaceholder: string;
  submitBtn: string;
  submittingBtn: string;
  thankYouTitle: string;
  thankYouDesc: string;
  googleCardTitle: string;
  googleCardDesc: string;
  copyReviewBtn: string;
  copiedBtn: string;
  shareGoogleBtn: string;
  alreadySubmittedTitle: string;
  alreadySubmittedDesc: string;
  minCharsError: string;
}

const COPY_BY_LOCALE: Record<string, ReviewCopy> = {
  en: {
    verifiedBadge: "Verified Completed Booking",
    heading: "Share Your Photoshoot Experience",
    subheading:
      "Your honest review helps future travelers know what to expect from this package.",
    ratingLabel: "Your Overall Rating",
    ratingLabels: {
      1: "Poor",
      2: "Fair",
      3: "Good",
      4: "Very Good",
      5: "Excellent",
    },
    nameLabel: "Display Name",
    nameHint: "Shown publicly next to your review (e.g. Sarah M.)",
    titleLabel: "Short Headline (optional)",
    titlePlaceholder: "e.g. Magical sunrise rooftop photos!",
    commentLabel: "Your Review",
    commentPlaceholder:
      "Tell other travelers about the photographer, location, posing guidance, and your final edited photos...",
    submitBtn: "Publish Verified Review",
    submittingBtn: "Publishing...",
    thankYouTitle: "Thank You — Your Verified Review Is Live!",
    thankYouDesc:
      "Your review has been published on the package page to help fellow travelers.",
    googleCardTitle: "Would you also like to share it on Google?",
    googleCardDesc:
      "If you have 15 seconds, copy your review below and paste it on our Google Maps profile. Every genuine review means the world to our local studio.",
    copyReviewBtn: "Copy Review Text",
    copiedBtn: "Copied!",
    shareGoogleBtn: "Leave Review on Google Maps",
    alreadySubmittedTitle: "Thank You — Review Already Submitted",
    alreadySubmittedDesc:
      "We already received your verified review for this photoshoot booking.",
    minCharsError: "Please write at least 10 characters.",
  },
  de: {
    verifiedBadge: "Verifizierte abgeschlossene Buchung",
    heading: "Teilen Sie Ihre Fotoshooting-Erfahrung",
    subheading:
      "Ihre ehrliche Bewertung hilft zukünftigen Reisenden bei der Wahl des passenden Pakets.",
    ratingLabel: "Ihre Gesamtbewertung",
    ratingLabels: {
      1: "Schlecht",
      2: "Ausreichend",
      3: "Gut",
      4: "Sehr gut",
      5: "Ausgezeichnet",
    },
    nameLabel: "Anzeigename",
    nameHint:
      "Wird öffentlich neben Ihrer Bewertung angezeigt (z. B. Sarah M.)",
    titleLabel: "Kurze Überschrift (optional)",
    titlePlaceholder: "z. B. Traumhafte Sonnenaufgangsfotos!",
    commentLabel: "Ihre Bewertung",
    commentPlaceholder:
      "Erzählen Sie anderen Reisenden vom Fotografen, der Location, dem Posing und Ihren fertigen Fotos...",
    submitBtn: "Verifizierte Bewertung veröffentlichen",
    submittingBtn: "Wird veröffentlicht...",
    thankYouTitle: "Vielen Dank — Ihre Bewertung ist online!",
    thankYouDesc:
      "Ihre verifizierte Bewertung wurde auf der Paketseite veröffentlicht.",
    googleCardTitle: "Möchten Sie Ihre Bewertung auch auf Google teilen?",
    googleCardDesc:
      "Kopieren Sie Ihren Text mit einem Klick und fügen Sie ihn auf unserem Google-Maps-Profil ein.",
    copyReviewBtn: "Bewertungstext kopieren",
    copiedBtn: "Kopiert!",
    shareGoogleBtn: "Auf Google Maps bewerten",
    alreadySubmittedTitle: "Vielen Dank — Bewertung bereits eingereicht",
    alreadySubmittedDesc:
      "Für diese Buchung wurde bereits eine verifizierte Bewertung gespeichert.",
    minCharsError: "Bitte schreiben Sie mindestens 10 Zeichen.",
  },
  fr: {
    verifiedBadge: "Réservation vérifiée et terminée",
    heading: "Partagez votre expérience photo",
    subheading:
      "Votre avis sincère aide les futurs voyageurs à choisir le forfait idéal.",
    ratingLabel: "Votre note globale",
    ratingLabels: {
      1: "Médiocre",
      2: "Passable",
      3: "Bien",
      4: "Très bien",
      5: "Excellent",
    },
    nameLabel: "Nom affiché",
    nameHint: "Affiché publiquement avec votre avis (ex. Sarah M.)",
    titleLabel: "Titre court (optionnel)",
    titlePlaceholder: "ex. Séance magique au lever du soleil !",
    commentLabel: "Votre avis",
    commentPlaceholder:
      "Parlez du photographe, du lieu, des conseils de pose et de vos photos retouchées...",
    submitBtn: "Publier mon avis vérifié",
    submittingBtn: "Publication...",
    thankYouTitle: "Merci — Votre avis vérifié est en ligne !",
    thankYouDesc:
      "Votre avis a été publié sur la page du forfait pour guider les prochains voyageurs.",
    googleCardTitle: "Souhaitez-vous aussi le partager sur Google ?",
    googleCardDesc:
      "Copiez votre texte ci-dessous en un clic et collez-le sur notre fiche Google Maps.",
    copyReviewBtn: "Copier mon avis",
    copiedBtn: "Copié !",
    shareGoogleBtn: "Publier sur Google Maps",
    alreadySubmittedTitle: "Merci — Avis déjà envoyé",
    alreadySubmittedDesc:
      "Nous avons déjà reçu votre avis vérifié pour cette séance photo.",
    minCharsError: "Veuillez écrire au moins 10 caractères.",
  },
  es: {
    verifiedBadge: "Reserva verificada y completada",
    heading: "Comparte tu experiencia fotográfica",
    subheading:
      "Tu opinión sincera ayuda a otros viajeros a elegir el paquete perfecto en Estambul.",
    ratingLabel: "Tu valoración general",
    ratingLabels: {
      1: "Mala",
      2: "Regular",
      3: "Buena",
      4: "Muy buena",
      5: "Excelente",
    },
    nameLabel: "Nombre visible",
    nameHint: "Se mostrará públicamente junto a tu reseña (ej. Sarah M.)",
    titleLabel: "Título corto (opcional)",
    titlePlaceholder: "ej. ¡Fotos increíbles al amanecer!",
    commentLabel: "Tu reseña",
    commentPlaceholder:
      "Cuéntanos sobre el fotógrafo, la ubicación, la guía de poses y tus fotos editadas...",
    submitBtn: "Publicar reseña verificada",
    submittingBtn: "Publicando...",
    thankYouTitle: "¡Gracias — Tu reseña verificada ya está publicada!",
    thankYouDesc:
      "Tu reseña ya aparece en la página del paquete para ayudar a otros viajeros.",
    googleCardTitle: "¿Te gustaría compartirla también en Google?",
    googleCardDesc:
      "Copia tu texto con un clic y pégalo en nuestro perfil de Google Maps.",
    copyReviewBtn: "Copiar texto de la reseña",
    copiedBtn: "¡Copiado!",
    shareGoogleBtn: "Dejar reseña en Google Maps",
    alreadySubmittedTitle: "Gracias — Reseña ya enviada",
    alreadySubmittedDesc:
      "Ya hemos recibido tu reseña verificada para esta reserva.",
    minCharsError: "Escribe al menos 10 caracteres.",
  },
  ru: {
    verifiedBadge: "Подтверждённое завершённое бронирование",
    heading: "Поделитесь впечатлениями о фотосессии",
    subheading:
      "Ваш честный отзыв поможет другим путешественникам выбрать подходящий пакет.",
    ratingLabel: "Общая оценка",
    ratingLabels: {
      1: "Плохо",
      2: "Удовлетворительно",
      3: "Хорошо",
      4: "Очень хорошо",
      5: "Отлично",
    },
    nameLabel: "Отображаемое имя",
    nameHint: "Будет показано рядом с отзывом (например, Анна К.)",
    titleLabel: "Короткий заголовок (необязательно)",
    titlePlaceholder: "например, Волшебная съёмка на рассвете!",
    commentLabel: "Ваш отзыв",
    commentPlaceholder:
      "Расскажите о фотографе, локации, помощи с позированием и готовых фотографиях...",
    submitBtn: "Опубликовать отзыв",
    submittingBtn: "Публикация...",
    thankYouTitle: "Спасибо — ваш проверенный отзыв опубликован!",
    thankYouDesc:
      "Отзыв уже появился на странице пакета и поможет будущим гостям.",
    googleCardTitle: "Хотите также поделиться отзывом в Google?",
    googleCardDesc:
      "Скопируйте текст одним нажатием и вставьте его в наш профиль Google Maps.",
    copyReviewBtn: "Скопировать текст отзыва",
    copiedBtn: "Скопировано!",
    shareGoogleBtn: "Оставить отзыв в Google Maps",
    alreadySubmittedTitle: "Спасибо — отзыв уже отправлен",
    alreadySubmittedDesc:
      "Мы уже получили ваш проверенный отзыв по этому бронированию.",
    minCharsError: "Пожалуйста, напишите минимум 10 символов.",
  },
  ro: {
    verifiedBadge: "Rezervare verificată și finalizată",
    heading: "Spune-ne cum a fost ședința ta foto",
    subheading:
      "Recenzia ta sinceră îi ajută pe viitorii călători să aleagă pachetul potrivit.",
    ratingLabel: "Evaluarea ta generală",
    ratingLabels: {
      1: "Slab",
      2: "Acceptabil",
      3: "Bun",
      4: "Foarte bun",
      5: "Excelent",
    },
    nameLabel: "Nume afișat",
    nameHint: "Afișat public lângă recenzie (ex. Elena M.)",
    titleLabel: "Titlu scurt (opțional)",
    titlePlaceholder: "ex. Fotografii magice la răsărit!",
    commentLabel: "Recenzia ta",
    commentPlaceholder:
      "Povestește despre fotograf, locație, îndrumarea la pozare și fotografiile finale...",
    submitBtn: "Publică recenzia verificată",
    submittingBtn: "Se publică...",
    thankYouTitle: "Mulțumim — Recenzia ta verificată este publicată!",
    thankYouDesc:
      "Recenzia ta a fost publicată pe pagina pachetului pentru a ajuta alți călători.",
    googleCardTitle: "Dorești să o distribui și pe Google?",
    googleCardDesc:
      "Copiază textul cu un singur click și adaugă-l pe profilul nostru Google Maps.",
    copyReviewBtn: "Copiază textul recenziei",
    copiedBtn: "Copiat!",
    shareGoogleBtn: "Lasă recenzie pe Google Maps",
    alreadySubmittedTitle: "Mulțumim — Recenzia a fost deja trimisă",
    alreadySubmittedDesc:
      "Am primit deja recenzia ta verificată pentru această rezervare.",
    minCharsError: "Te rugăm să scrii cel puțin 10 caractere.",
  },
};

export interface ReviewSubmissionFormProps {
  bookingId: string;
  token?: string;
  locale: string;
  packageTitle: string;
  packageCoverImage?: string | null;
  shootDate?: string | null;
  defaultDisplayName: string;
  googleReviewUrl: string;
  existingReview?: {
    rating: number;
    comment: string;
  } | null;
}

export function ReviewSubmissionForm({
  bookingId,
  token,
  locale,
  packageTitle,
  packageCoverImage,
  shootDate,
  defaultDisplayName,
  googleReviewUrl,
  existingReview,
}: ReviewSubmissionFormProps) {
  const copy = COPY_BY_LOCALE[locale] || COPY_BY_LOCALE.en;

  const [rating, setRating] = useState<number>(existingReview?.rating || 5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [customerName, setCustomerName] = useState<string>(defaultDisplayName);
  const [title, setTitle] = useState<string>("");
  const [comment, setComment] = useState<string>(existingReview?.comment || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(Boolean(existingReview));
  const [copied, setCopied] = useState(false);

  const activeRating = hoverRating || rating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 10) {
      toast.error(copy.minCharsError);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/reviews/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          token,
          customerName: customerName.trim(),
          rating,
          title: title.trim(),
          comment: comment.trim(),
          locale,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to publish review");
      }

      setIsSubmitted(true);
      toast.success(copy.thankYouTitle);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not publish review",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyReview = async () => {
    const textToCopy = title.trim()
      ? `${title.trim()} — ${comment.trim()}`
      : comment.trim();
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Could not copy automatically");
    }
  };

  const handleGoogleShareClick = () => {
    fetch("/api/reviews/submit", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ bookingId, token }),
    }).catch(() => {});
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Package Header Card */}
      <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] py-0 gap-0">
        <div className="flex flex-col sm:flex-row items-stretch">
          {packageCoverImage && (
            <div className="relative h-44 sm:h-auto sm:w-44 shrink-0 bg-muted">
              <Image
                src={packageCoverImage}
                alt={packageTitle}
                fill
                sizes="(max-width: 640px) 100vw, 176px"
                className="object-cover"
              />
            </div>
          )}
          <div className="p-5 sm:p-6 flex flex-col justify-center space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {copy.verifiedBadge}
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-normal text-foreground tracking-tight leading-snug">
              {packageTitle}
            </h1>
            {shootDate && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {shootDate}
              </p>
            )}
          </div>
        </div>
      </Card>

      {isSubmitted ? (
        <Card className="rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)]">
          <CardContent className="p-6 sm:p-8 space-y-6 text-center">
            <div className="w-14 h-14 rounded-full bg-primary/15 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7 text-primary" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-serif font-normal text-foreground">
                {existingReview
                  ? copy.alreadySubmittedTitle
                  : copy.thankYouTitle}
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto leading-relaxed">
                {existingReview ? copy.alreadySubmittedDesc : copy.thankYouDesc}
              </p>
            </div>

            {/* Neutral, non-gated Google Maps Review invitation */}
            <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:p-6 space-y-4 text-left">
              <div className="space-y-1.5">
                <h3 className="text-lg font-serif font-normal text-foreground">
                  {copy.googleCardTitle}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {copy.googleCardDesc}
                </p>
              </div>

              {comment.trim() && (
                <div className="rounded-xl border border-border/70 bg-background/80 p-3.5 text-sm text-foreground/90 italic">
                  &ldquo;{comment.trim()}&rdquo;
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                {comment.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCopyReview}
                    className="rounded-full h-11 px-5"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 mr-2 text-primary" />
                        {copy.copiedBtn}
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-2" />
                        {copy.copyReviewBtn}
                      </>
                    )}
                  </Button>
                )}

                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleGoogleShareClick}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground px-6 h-11 text-sm font-medium transition-colors"
                >
                  <span>{copy.shareGoogleBtn}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)]">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-serif font-normal text-foreground tracking-tight">
                {copy.heading}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {copy.subheading}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Star Rating Picker */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">
                  {copy.ratingLabel}
                </Label>
                <div
                  role="radiogroup"
                  aria-label={copy.ratingLabel}
                  className="flex items-center gap-1.5"
                >
                  {[1, 2, 3, 4, 5].map((starValue) => (
                    <button
                      key={starValue}
                      type="button"
                      role="radio"
                      aria-checked={rating === starValue}
                      aria-label={`${starValue} / 5 - ${copy.ratingLabels[starValue]}`}
                      onClick={() => setRating(starValue)}
                      onMouseEnter={() => setHoverRating(starValue)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="inline-flex items-center justify-center w-11 h-11 rounded-full hover:bg-primary/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Star
                        className={cn(
                          "w-7 h-7 transition-colors",
                          starValue <= activeRating
                            ? "fill-primary text-primary"
                            : "text-muted-foreground/40",
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-medium text-foreground tabular-nums">
                    {activeRating}.0 — {copy.ratingLabels[activeRating]}
                  </span>
                </div>
              </div>

              {/* Display Name */}
              <div className="space-y-1.5">
                <Label htmlFor="reviewer-name">{copy.nameLabel}</Label>
                <Input
                  id="reviewer-name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  disabled={isSubmitting}
                  className="h-11 bg-background"
                />
                <p className="text-xs text-muted-foreground">{copy.nameHint}</p>
              </div>

              {/* Optional Short Headline */}
              <div className="space-y-1.5">
                <Label htmlFor="review-title">{copy.titleLabel}</Label>
                <Input
                  id="review-title"
                  maxLength={120}
                  placeholder={copy.titlePlaceholder}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isSubmitting}
                  className="h-11 bg-background"
                />
              </div>

              {/* Comment */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="review-comment">{copy.commentLabel}</Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {comment.trim().length} / 2000
                  </span>
                </div>
                <Textarea
                  id="review-comment"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={5}
                  placeholder={copy.commentPlaceholder}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  disabled={isSubmitting}
                  className="bg-background resize-y"
                />
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting || comment.trim().length < 10}
                className="w-full rounded-full h-12 text-base font-medium"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {copy.submittingBtn}
                  </>
                ) : (
                  copy.submitBtn
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
