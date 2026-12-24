import { revalidatePath, revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isServerAdmin } from "@/lib/auth-server";
import {
  deleteBlogPost,
  getBlogPostByIdWithAllTranslations,
  updateBlogPost,
} from "@/lib/blog/blog-service";
import {
  DatabaseConnectionError,
  handleSupabaseError,
  logError,
  sanitizeErrorForProduction,
  ValidationError,
} from "@/lib/errors";
import { submitToIndexNow } from "@/lib/indexnow";
import { pagesContentService } from "@/lib/pages-content-service";
import {
  checkRateLimit,
  createRateLimitError,
  getClientIP,
} from "@/lib/rate-limit";

import { blogUpdateSchema } from "@/lib/validations/blog-validations";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const startTime = Date.now();

  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIP(request);

    // Rate limiting
    const rateLimitResult = await checkRateLimit(ip, {
      windowMs: 60 * 1000,
      maxRequests: 60,
    });

    if (!rateLimitResult.success) {
      logError(new Error("Rate limit exceeded"), {
        ip,
        endpoint: "admin-blog-get",
      });
      return createRateLimitError(rateLimitResult.resetTime);
    }

    const { id } = await params;
    const post = await getBlogPostByIdWithAllTranslations(id);

    if (!post) {
      return NextResponse.json(
        { error: "Blog post not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, post });
  } catch (error: unknown) {
    const duration = Date.now() - startTime;
    logError(error, {
      endpoint: "admin-blog-get",
      duration,
      action: "unexpected_error",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const startTime = Date.now();

  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIP(request);

    // Rate limiting
    const rateLimitResult = await checkRateLimit(ip, {
      windowMs: 60 * 1000,
      maxRequests: 20,
    });

    if (!rateLimitResult.success) {
      logError(new Error("Rate limit exceeded"), {
        ip,
        endpoint: "admin-blog-update",
      });
      return createRateLimitError(rateLimitResult.resetTime);
    }

    const body = await request.json();

    // Validate request body
    const validationResult = blogUpdateSchema.safeParse(body);
    if (!validationResult.success) {
      const validationError = new ValidationError("Invalid request data");
      logError(validationError, {
        ip,
        endpoint: "admin-blog-update",
        validationIssues: validationResult.error.issues,
      });

      return NextResponse.json(
        {
          error: sanitizeErrorForProduction(validationError),
          details:
            process.env.NODE_ENV === "development"
              ? validationResult.error.issues
              : undefined,
        },
        { status: 400 },
      );
    }

    try {
      const { id } = await params;

      // Fetch current post to check status before update
      const currentPost = await getBlogPostByIdWithAllTranslations(id);
      const _isNewlyPublished =
        currentPost &&
        currentPost.status !== "published" &&
        validationResult.data.status === "published";

      const post = await updateBlogPost(id, validationResult.data);

      if (!post) {
        return NextResponse.json(
          { error: "Blog post not found" },
          { status: 404 },
        );
      }

      // Revalidate blog cache tag and site layout so updated blog data shows immediately on frontend
      revalidateTag("blog", "max");
      revalidatePath("/", "layout");

      // Automatically notify IndexNow when a published blog post is updated or newly published
      const translationsMap =
        validationResult.data.translations || currentPost?.translations;
      if (post.status === "published" && translationsMap) {
        pagesContentService
          .getPageBySlug("blog")
          .then((blogPage) => {
            const urls: string[] = [];
            for (const [loc, trans] of Object.entries(translationsMap)) {
              if (trans?.slug) {
                const parentSeg =
                  pagesContentService.getCorePageSegment(
                    blogPage || "blog",
                    loc,
                  ) || "blog";
                urls.push(`/${loc}/${parentSeg}/${trans.slug}`);
              }
            }
            if (urls.length > 0) {
              return submitToIndexNow(urls);
            }
          })
          .catch(() => {});
      }

      return NextResponse.json({
        success: true,
        post,
      });
    } catch (supabaseError: unknown) {
      const dbError = new DatabaseConnectionError();
      logError(handleSupabaseError(supabaseError), {
        ip,
        endpoint: "admin-blog-update",
        action: "database_operation",
      });

      return NextResponse.json(
        {
          error: sanitizeErrorForProduction(dbError),
          details:
            process.env.NODE_ENV === "development"
              ? handleSupabaseError(supabaseError).message
              : undefined,
        },
        { status: 503 },
      );
    }
  } catch (error: unknown) {
    const duration = Date.now() - startTime;
    logError(error, {
      endpoint: "admin-blog-update",
      duration,
      action: "unexpected_error",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const startTime = Date.now();

  try {
    if (!(await isServerAdmin())) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIP(request);

    // Rate limiting
    const rateLimitResult = await checkRateLimit(ip, {
      windowMs: 60 * 1000,
      maxRequests: 10,
    });

    if (!rateLimitResult.success) {
      logError(new Error("Rate limit exceeded"), {
        ip,
        endpoint: "admin-blog-delete",
      });
      return createRateLimitError(rateLimitResult.resetTime);
    }

    try {
      const { id } = await params;
      const success = await deleteBlogPost(id);

      if (!success) {
        return NextResponse.json(
          { error: "Failed to delete blog post" },
          { status: 500 },
        );
      }

      revalidateTag("blog", "max");
      revalidatePath("/", "layout");

      return NextResponse.json({
        success: true,
        message: "Blog post deleted successfully",
      });
    } catch (supabaseError: unknown) {
      const dbError = new DatabaseConnectionError();
      logError(handleSupabaseError(supabaseError), {
        ip,
        endpoint: "admin-blog-delete",
        action: "database_operation",
      });

      return NextResponse.json(
        {
          error: sanitizeErrorForProduction(dbError),
          details:
            process.env.NODE_ENV === "development"
              ? handleSupabaseError(supabaseError).message
              : undefined,
        },
        { status: 503 },
      );
    }
  } catch (error: unknown) {
    const duration = Date.now() - startTime;
    logError(error, {
      endpoint: "admin-blog-delete",
      duration,
      action: "unexpected_error",
    });

    return NextResponse.json(
      { error: sanitizeErrorForProduction(error) },
      { status: 500 },
    );
  }
}
