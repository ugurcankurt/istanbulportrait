import { reviewsService } from "@/lib/reviews-service";
import { ReviewsClient } from "./reviews-client";

// Server component for Reviews

export async function ReviewsSection({
  locale = "en",
  header,
}: {
  locale?: string;
  header?: React.ReactNode;
} = {}) {
  try {
    // Fetch reviews on server-side only
    const { reviews } = await reviewsService.fetchGoogleReviews(locale);
    const aggregateRating = await reviewsService.getAggregateRating();

    // Only render if we have reviews
    if (!reviews || reviews.length === 0) {
      return null; // Don't render empty reviews section
    }

    // Limit homepage carousel to 8 most recent reviews and cap excerpt length
    // (cards are visually clamped to 4-5 lines, so keeping excerpts concise improves DOM weight & readability)
    const trimReviewExcerpt = (text: string, maxWords = 55) => {
      const words = text.trim().split(/\s+/);
      if (words.length <= maxWords) return text.trim();
      return `${words
        .slice(0, maxWords)
        .join(" ")
        .replace(/[,;:\s]+$/, "")}…`;
    };

    const writtenReviews = reviews.filter(
      (review) => (review.text || "").trim().length > 0,
    );
    const sourceReviews = writtenReviews.length > 0 ? writtenReviews : reviews;

    const displayReviews = sourceReviews.slice(0, 8).map((review) => ({
      ...review,
      text: trimReviewExcerpt(review.text || ""),
    }));

    // Pass data to client component for UI rendering
    return (
      <ReviewsClient
        reviews={displayReviews}
        aggregateRating={aggregateRating}
        header={header}
      />
    );
  } catch (error) {
    console.error("Error loading reviews on server:", error);

    // Return null instead of error message to avoid showing incomplete sections
    return null;
  }
}
