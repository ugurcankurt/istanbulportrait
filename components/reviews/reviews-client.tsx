"use client";

import { ExternalLink, Quote, Star } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { cn } from "@/lib/utils";
import type { AggregateRating, GoogleReview } from "@/types/reviews";

interface ReviewsClientProps {
  reviews: GoogleReview[];
  aggregateRating: AggregateRating;
  header?: React.ReactNode;
}

export function ReviewsClient({
  reviews,
  aggregateRating,
  header,
}: ReviewsClientProps) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  const isRtl = false;

  const renderStars = (rating: number, size: "sm" | "md" | "lg" = "md") => {
    const sizeClasses = {
      sm: "w-3 h-3",
      md: "w-4 h-4",
      lg: "w-5 h-5",
    };

    return (
      <div
        className="flex items-center space-x-0.5"
        role="img"
        aria-label={`${rating} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            aria-hidden="true"
            className={`${sizeClasses[size]} ${
              star <= rating
                ? "fill-primary text-primary"
                : "fill-muted text-muted"
            }`}
          />
        ))}
      </div>
    );
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const localeMap: Record<string, string> = {
        en: "en-US",
        ru: "ru-RU",
        es: "es-ES",
        fr: "fr-FR",
        de: "de-DE",
        ro: "ro-RO",
      };
      return date.toLocaleDateString(localeMap[locale] || "en-US", {
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  if (!reviews || reviews.length === 0) {
    return null;
  }

  return (
    <section
      id="reviews"
      className="py-14 sm:py-20 bg-muted/15 border-y border-border/50"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {header}

        {/* Reviews Carousel */}
        <div className="mx-auto">
          <Carousel
            opts={{
              align: "start",
              loop: true,
              direction: isRtl ? "rtl" : "ltr",
            }}
            className="w-full"
          >
            <CarouselContent className="-ms-2 md:-ms-4">
              {reviews.map((review) => (
                <CarouselItem
                  key={review.id}
                  className="ps-2 md:ps-4 md:basis-1/2 lg:basis-1/3"
                >
                  <div className="h-full p-2 sm:p-3 py-3 sm:py-4">
                    <Card className="h-full min-h-[280px] flex flex-col gap-3 rounded-2xl border-border/70 bg-card shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-shadow duration-200">
                      <CardHeader className="relative pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-3">
                            {/* User Avatar */}
                            <div className="w-11 h-11 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0 img-frame">
                              {review.author.photoUrl ? (
                                <Image
                                  src={review.author.photoUrl}
                                  alt={review.author.name}
                                  width={44}
                                  height={44}
                                  unoptimized
                                  className="rounded-full object-cover"
                                />
                              ) : (
                                <span className="text-sm font-semibold text-muted-foreground">
                                  {review.author.name.charAt(0)}
                                </span>
                              )}
                            </div>

                            {/* User Info */}
                            <div className="flex-1 min-w-0">
                              <h3 className="text-base sm:text-lg font-serif font-normal text-foreground mb-1 block tracking-tight truncate">
                                {review.author.name}
                              </h3>
                              <div className="flex items-center gap-2 mb-1">
                                {renderStars(review.rating, "sm")}
                                <span className="text-xs font-medium text-foreground tabular-nums">
                                  {review.rating}/5
                                </span>
                              </div>
                              <time
                                dateTime={
                                  !Number.isNaN(Date.parse(review.date))
                                    ? review.date
                                    : undefined
                                }
                                className="text-xs text-muted-foreground font-normal tabular-nums"
                              >
                                {formatDate(review.date)}
                              </time>
                            </div>
                          </div>

                          {/* Quote Icon */}
                          <Quote
                            aria-hidden="true"
                            className="w-5 h-5 text-primary/25 shrink-0 mt-1"
                          />
                        </div>
                      </CardHeader>

                      <CardContent className="relative pt-0 flex-1 flex flex-col justify-start">
                        <div className="relative">
                          {/* Quote */}
                          <blockquote className="font-serif text-base leading-relaxed text-foreground/90 italic relative pl-4">
                            <div className="absolute left-0 top-1 bottom-1 w-0.5 bg-border" />
                            <p className="relative z-10 line-clamp-4 md:line-clamp-5">
                              &ldquo;{review.text}&rdquo;
                            </p>
                          </blockquote>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>

            {/* Carousel Navigation + View All Reviews */}
            <div className="flex items-center justify-between gap-4 mt-8 sm:mt-10">
              <div className="flex items-center gap-2">
                <CarouselPrevious className="static translate-y-0 h-11 w-11" />
                <CarouselNext className="static translate-y-0 h-11 w-11" />
              </div>

              <a
                href="https://maps.app.goo.gl/Q2v1FDMw5LJHBBCA9"
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "inline-flex items-center gap-2 group h-11 px-6 rounded-full font-medium shadow-[var(--shadow-sm)] border-primary/25 bg-primary/5 hover:bg-primary/10 text-primary",
                )}
              >
                <span>{t("view_all")}</span>
                <ExternalLink className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-200" />
              </a>
            </div>
          </Carousel>
        </div>
      </div>
    </section>
  );
}
