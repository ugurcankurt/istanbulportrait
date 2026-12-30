import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { settingsService } from "./settings-service";
import {
  createServerSupabaseAdminClient,
  createServerSupabaseClient,
} from "./supabase/server";

// Server-side authentication utilities
// ONLY use these in Server Components, API routes, and middleware

export async function getServerUser(): Promise<User | null> {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      // Ignore AuthSessionMissingError for anonymous visitors
      if (
        error.name !== "AuthSessionMissingError" &&
        !error.message.includes("Auth session missing")
      ) {
        console.error("Auth: Get user error:", error);
      }
      return null;
    }

    return user;
  } catch (error) {
    console.error("Auth: Get current user error:", error);
    return null;
  }
}

export async function getServerSession() {
  try {
    const supabase = await createServerSupabaseClient();

    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      console.error("Server: Get session error:", error);
      return null;
    }

    return session;
  } catch (error) {
    console.error("Server: Get session error:", error);
    return null;
  }
}

export async function isServerAdmin(email?: string): Promise<boolean> {
  if (!email) {
    const user = await getServerUser();
    email = user?.email;
  }

  if (!email) {
    return false;
  }

  const settings = await settingsService.getSettings();
  const adminEmails = [
    settings.admin_email || "info@istanbulportrait.com",
    "info@istanbulportrait.com",
    "ugurcankurt@gmail.com",
  ];

  const isAdmin = adminEmails
    .map((e) => e.toLowerCase())
    .includes(email.toLowerCase());

  return isAdmin;
}

export async function requireServerAuth(): Promise<User> {
  const user = await getServerUser();
  if (!user) {
    throw new Error("Authentication required");
  }
  return user;
}

export async function requireServerAdmin(): Promise<User> {
  const user = await requireServerAuth();
  const isAdminUser = await isServerAdmin(user.email);

  if (!isAdminUser) {
    throw new Error("Admin access required");
  }

  return user;
}

/**
 * Server-Component page/layout guard for /admin/dashboard/** so unauthenticated or
 * non-admin requests never stream admin database records via RSC.
 */
export async function requireAdminPage(): Promise<User> {
  const user = await getServerUser();
  if (!user || !(await isServerAdmin(user.email))) {
    redirect("/admin/login");
  }
  return user;
}

export function getAdminErrorStatus(error: unknown): number {
  if (!(error instanceof Error)) return 500;
  if (error.message.includes("Authentication required")) return 401;
  if (error.message.includes("Admin access required")) return 403;
  return 500;
}

export async function createServerAdminClient() {
  const client = await createServerSupabaseAdminClient();
  return client;
}

/**
 * Authorizes customer (or admin) access to a specific booking record.
 * Matches by Supabase Auth `user_id` OR case-insensitive `user_email`,
 * aligning API authorization with RLS (`Customers can read own bookings`)
 * and dashboard queries so legacy/rebooked guests with null `user_id` are never locked out.
 */
export async function canAccessBooking(
  user: User,
  booking: {
    id: string;
    user_id?: string | null;
    user_email?: string | null;
  },
): Promise<boolean> {
  if (booking.user_id && booking.user_id === user.id) {
    return true;
  }

  if (
    booking.user_email &&
    user.email &&
    booking.user_email.trim().toLowerCase() === user.email.trim().toLowerCase()
  ) {
    return true;
  }

  return isServerAdmin(user.email);
}
