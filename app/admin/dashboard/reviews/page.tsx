"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AdminPackageReview {
  id: string;
  booking_id: string;
  package_slug: string;
  package_title: string;
  customer_name: string;
  customer_email: string;
  rating: number;
  title: string | null;
  comment: string;
  locale: string;
  status: "pending" | "published" | "hidden";
  shared_to_google: boolean;
  shoot_date: string | null;
  created_at: string;
}

interface EligibleBooking {
  id: string;
  package_id: string;
  package_title: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  booking_date: string;
  locale: string | null;
  review_invite_sent_at: string | null;
  review_url: string;
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<AdminPackageReview[]>([]);
  const [eligibleBookings, setEligibleBookings] = useState<EligibleBooking[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sendingIds, setSendingIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reviews");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load reviews");
      setReviews(data.reviews || []);
      setEligibleBookings(data.eligibleBookings || []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load reviews",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleStatus = async (review: AdminPackageReview) => {
    const nextStatus = review.status === "published" ? "hidden" : "published";
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: review.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setReviews((prev) =>
        prev.map((r) =>
          r.id === review.id ? { ...r, status: nextStatus } : r,
        ),
      );
      toast.success(
        nextStatus === "published"
          ? "Review published & schema/IndexNow updated"
          : "Review hidden & cache revalidated",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this review permanently?")) return;
    try {
      const res = await fetch(
        `/api/admin/reviews?id=${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      setReviews((prev) => prev.filter((r) => r.id !== id));
      toast.success("Review deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const sendInvites = async (bookingIds: string[]) => {
    if (bookingIds.length === 0) return;
    setSendingIds((prev) => new Set([...prev, ...bookingIds]));
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send invites");
      toast.success(
        `Sent ${data.sentCount} review invite(s)${data.failedCount ? ` (${data.failedCount} failed)` : ""}`,
      );
      setSelectedIds(new Set());
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setSendingIds((prev) => {
        const next = new Set(prev);
        for (const id of bookingIds) next.delete(id);
        return next;
      });
    }
  };

  const handleCopyLink = async (booking: EligibleBooking) => {
    try {
      await navigator.clipboard.writeText(booking.review_url);
      setCopiedId(booking.id);
      toast.success("Verified review link copied (ready for WhatsApp/Email)");
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const publishedReviews = reviews.filter((r) => r.status === "published");
  const avgRating =
    publishedReviews.length > 0
      ? (
          publishedReviews.reduce((acc, r) => acc + r.rating, 0) /
          publishedReviews.length
        ).toFixed(1)
      : "—";
  const sharedToGoogleCount = reviews.filter((r) => r.shared_to_google).length;
  const uninvitedCompleted = eligibleBookings.filter(
    (b) => !b.review_invite_sent_at && b.user_email?.includes("@"),
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 25) next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Verified Package Reviews
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Collect real per-package reviews from completed bookings to power
            Google Product Rich Results &amp; Google Maps reviews.
          </p>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
          Refresh
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Published Reviews
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {publishedReviews.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Verified Avg Rating
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums flex items-center gap-1.5">
              <Star className="w-5 h-5 fill-primary text-primary" />
              {avgRating}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Google Maps Clicks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {sharedToGoogleCount}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Completed Uninvited
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {uninvitedCompleted.length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="reviews" className="space-y-4">
        <TabsList>
          <TabsTrigger value="reviews">
            Submitted Reviews ({reviews.length})
          </TabsTrigger>
          <TabsTrigger value="invite">
            Invite Completed Clients ({eligibleBookings.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reviews" className="space-y-4">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : reviews.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No verified package reviews submitted yet. Use the &ldquo;Invite
                Completed Clients&rdquo; tab to invite past customers!
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {reviews.map((review) => (
                <Card key={review.id}>
                  <CardContent className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-sm">
                          <Star className="w-4 h-4 fill-primary text-primary" />
                          {review.rating}.0
                        </span>
                        <span className="font-medium text-foreground">
                          {review.customer_name}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {review.package_title}
                        </Badge>
                        <Badge
                          variant={
                            review.status === "published"
                              ? "default"
                              : "secondary"
                          }
                          className="text-xs capitalize"
                        >
                          {review.status}
                        </Badge>
                        {review.shared_to_google && (
                          <Badge
                            variant="outline"
                            className="text-xs text-emerald-600 border-emerald-500/30"
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Shared to Google
                          </Badge>
                        )}
                      </div>

                      {review.title && (
                        <p className="font-medium text-sm text-foreground">
                          {review.title}
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {review.comment}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {review.customer_email} · Shoot:{" "}
                        {review.shoot_date || "—"} · Locale:{" "}
                        {review.locale.toUpperCase()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleStatus(review)}
                      >
                        {review.status === "published" ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5 mr-1.5" />
                            Hide
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 mr-1.5" />
                            Publish
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDelete(review.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="invite" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Select up to 25 completed bookings to send neutral review
              invitation emails, or copy any link to send via WhatsApp.
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const top25 = uninvitedCompleted
                    .slice(0, 25)
                    .map((b) => b.id);
                  setSelectedIds(new Set(top25));
                }}
                disabled={uninvitedCompleted.length === 0}
              >
                Select 25 Uninvited
              </Button>
              <Button
                size="sm"
                disabled={selectedIds.size === 0 || sendingIds.size > 0}
                onClick={() => sendInvites(Array.from(selectedIds))}
              >
                {sendingIds.size > 0 ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                )}
                Send Selected ({selectedIds.size})
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {eligibleBookings.map((booking) => {
              const hasEmail = booking.user_email?.includes("@");
              const isSending = sendingIds.has(booking.id);
              return (
                <Card key={booking.id}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Checkbox
                        checked={selectedIds.has(booking.id)}
                        disabled={!hasEmail}
                        onCheckedChange={() => toggleSelect(booking.id)}
                        className="mt-1"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-sm">
                            {booking.user_name}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            {booking.package_title}
                          </Badge>
                          {booking.review_invite_sent_at ? (
                            <Badge variant="secondary" className="text-xs">
                              Invited{" "}
                              {new Date(
                                booking.review_invite_sent_at,
                              ).toLocaleDateString()}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-xs text-amber-600 border-amber-500/30"
                            >
                              Not Invited
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {booking.user_email || "No email"} · Shoot:{" "}
                          {booking.booking_date} ·{" "}
                          {(booking.locale || "en").toUpperCase()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopyLink(booking)}
                      >
                        {copiedId === booking.id ? (
                          <Check className="w-3.5 h-3.5 mr-1.5 text-primary" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Copy Link
                      </Button>
                      <Button
                        size="sm"
                        disabled={!hasEmail || isSending}
                        onClick={() => sendInvites([booking.id])}
                      >
                        {isSending ? (
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        ) : (
                          <Mail className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        {booking.review_invite_sent_at ? "Resend" : "Send"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
