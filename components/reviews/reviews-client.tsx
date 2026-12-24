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
      <div className="flex items-center space-x-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${sizeClasses[size]} ${
              star <= rating
                ? "fill-yellow-400 text-yellow-400 drop-shadow-sm"
                : "fill-gray-300 text-gray-300"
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
      className="py-8 sm:py-10 bg-gradient-to-b from-background to-muted/20"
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
                  <div className="h-full p-2 sm:p-3 py-4 sm:py-6">
                    <Card className="h-full min-h-[300px] flex flex-col gap-2 rounded-[2rem] border-[0.5px] border-border/50 bg-background shadow-md hover:shadow-xl transition-all duration-500">
                      <CardHeader className="relative pb-0">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3">
                            {/* User Avatar */}
                            <div className="w-12 h-12 rounded-[1.25rem] bg-muted flex items-center justify-center overflow-hidden shrink-0">
                              {review.author.photoUrl ? (
                                <Image
                                  src={review.author.photoUrl}
                                  alt={review.author.name}
                                  width={48}
                                  height={48}
                                  className="rounded-[1.25rem] object-cover"
                                />
                              ) : (
                                <span className="text-sm font-bold text-muted-foreground">
                                  {review.author.name.charAt(0)}
                                </span>
                              )}
                            </div>

                            {/* User Info */}
                            <div className="flex-1 min-w-0">
                              <strong className="text-base sm:text-lg font-serif font-normal text-foreground mb-1 block tracking-tight">
                                {review.author.name}
                              </strong>
                              <div className="flex items-center gap-2 mb-1.5">
                                {renderStars(review.rating, "sm")}
                                <span className="text-xs font-medium text-foreground">
                                  {review.rating}/5
                                </span>
                              </div>
                              <time
                                dateTime={
                                  !Number.isNaN(Date.parse(review.date))
                                    ? review.date
                                    : undefined
                                }
                                className="text-[11px] sm:text-xs uppercase tracking-[0.16em] text-muted-foreground font-medium"
                              >
                                {formatDate(review.date)}
                              </time>
                            </div>
                          </div>

                          {/* Quote Icon */}
                          <Quote className="w-6 h-6 text-primary/30 shrink-0 mt-1" />
                        </div>
                      </CardHeader>

                      <CardContent className="relative pt-0 flex-1 flex flex-col justify-start">
                        <div className="relative">
                          {/* Quote */}
                          <blockquote className="font-serif text-base lg:text-lg leading-relaxed text-foreground/90 italic relative pl-5">
                            <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-border" />
                            <span className="relative z-10 line-clamp-4 md:line-clamp-5">
                              "{review.text}"
                            </span>
                          </blockquote>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>

            {/* Carousel Navigation */}
            <CarouselPrevious className="hidden sm:flex" />
            <CarouselNext className="hidden sm:flex" />
          </Carousel>
        </div>

        {/* View All Reviews Button */}
        <div className="text-center mt-8 sm:mt-12 lg:mt-16">
          <a
            href="https://maps.app.goo.gl/Q2v1FDMw5LJHBBCA9"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "inline-flex items-center gap-2 group h-14 px-8 rounded-full font-semibold shadow-sm hover:scale-105 transition-transform border-[0.5px] border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary",
            )}
          >
            <span>{t("view_all")}</span>
            <ExternalLink className="w-4 h-4 group-hover:translate-x-1 transition-all duration-300" />
          </a>
        </div>
      </div>
    </section>
  );
}
