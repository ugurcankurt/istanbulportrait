/**
 * Blog Service
 * Database operations for blog system using Supabase
 */

import { unstable_cache } from "next/cache";
import { cache } from "react";
import { routing } from "@/i18n/routing";
import {
  isIndexableBlogTranslation,
  toStorageProxyPath,
} from "@/lib/seo-utils";
import { generateSlugFromTitle } from "@/lib/slug-generator";
import { supabaseAdmin } from "@/lib/supabase";
import type {
  BlogCategoryListResponse,
  BlogCategoryWithTranslation,
  BlogPost,
  BlogPostListResponse,
  BlogPostWithAllTranslations,
  BlogPostWithRelations,
  BlogQueryParams,
  BlogTagListResponse,
  BlogTagWithTranslation,
  CategoryFormData,
  Locale,
  TagFormData,
} from "@/types/blog";
import { calculateReadingTime } from "./blog-utils";

// =============================================
// BLOG POSTS
// =============================================

/**
 * Get published blog posts (public, ISR-cached)
 */
const fetchPublishedBlogPostsDirect = async (
  params: BlogQueryParams,
): Promise<BlogPostListResponse> => {
  const {
    page = 1,
    limit = 20,
    search = "",
    category_id,
    tag_id,
    locale = "en",
    is_featured,
    sort_by = "published_at",
    sort_order = "desc",
  } = params;

  let query = supabaseAdmin
    .from("blog_posts")
    .select(
      `
      *,
      translation:blog_post_translations!inner(
        id,
        title,
        slug,
        excerpt,
        content,
        locale
      ),
      categories:blog_post_categories(
        category:blog_categories(
          id,
          slug,
          icon,
          color,
          translations:blog_category_translations(name, description, locale)
        )
      ),
      tags:blog_post_tags(
        tag:blog_tags(
          id,
          slug,
          translations:blog_tag_translations(name, locale)
        )
      ),
      author:blog_authors(
        id,
        name,
        bio,
        avatar_url,
        role,
        social_links
      )
    `,
      { count: "exact" },
    )
    .eq("status", "published")
    .eq("translation.locale", locale)
    .not("published_at", "is", null);

  // Apply filters
  if (search) {
    query = query.ilike("translation.title", `%${search}%`);
  }

  if (category_id && category_id !== "all") {
    const { data: catPosts } = await supabaseAdmin
      .from("blog_post_categories")
      .select("post_id")
      .eq("category_id", category_id);
    const postIds = catPosts?.map((p: any) => p.post_id) || [];
    if (postIds.length > 0) {
      query = query.in("id", postIds);
    } else {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    }
  }

  if (tag_id && tag_id !== "all") {
    const { data: tagPosts } = await supabaseAdmin
      .from("blog_post_tags")
      .select("post_id")
      .eq("tag_id", tag_id);
    const postIds = tagPosts?.map((p: any) => p.post_id) || [];
    if (postIds.length > 0) {
      query = query.in("id", postIds);
    } else {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    }
  }

  if (typeof is_featured === "boolean") {
    query = query.eq("is_featured", is_featured);
  }

  // Sorting
  query = query.order(sort_by, { ascending: sort_order === "asc" });

  // Pagination
  const validPage = Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1);
  const validLimit = Math.max(
    1,
    Number.isFinite(limit) ? Math.floor(limit) : 12,
  );
  const from = (validPage - 1) * validLimit;
  const to = from + validLimit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) {
    // If error is PGRST103 (Requested range not satisfiable, e.g. page past last post),
    // gracefully return empty list with total count instead of crashing with 500
    if (error.code === "PGRST103") {
      return {
        posts: [],
        pagination: {
          page: validPage,
          limit: validLimit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / validLimit),
        },
      };
    }
    console.error("Error fetching blog posts:", error);
    throw new Error("Failed to fetch blog posts");
  }

  // Transform array translations to objects and filter by locale
  const transformedPosts = (data || []).map((post: any) => ({
    ...post,
    featured_image: post.featured_image
      ? toStorageProxyPath(post.featured_image)
      : post.featured_image,
    author: post.author
      ? {
          ...post.author,
          avatar_url: post.author.avatar_url
            ? toStorageProxyPath(post.author.avatar_url)
            : post.author.avatar_url,
        }
      : post.author,
    translation: Array.isArray(post.translation)
      ? post.translation[0]
      : post.translation,
    categories: (post.categories || [])
      .filter((cat: any) => cat.category)
      .map((cat: any) => ({
        ...cat,
        category: {
          ...cat.category,
          translation: Array.isArray(cat.category.translations)
            ? cat.category.translations.find((t: any) => t.locale === locale) ||
              cat.category.translations[0]
            : cat.category.translations,
        },
      })),
    tags: (post.tags || [])
      .filter((tag: any) => tag.tag)
      .map((tag: any) => ({
        ...tag,
        tag: {
          ...tag.tag,
          translation: Array.isArray(tag.tag.translations)
            ? tag.tag.translations.find((t: any) => t.locale === locale) ||
              tag.tag.translations[0]
            : tag.tag.translations,
        },
      })),
  }));

  return {
    posts: transformedPosts as unknown as BlogPostWithRelations[],
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  };
};

export const getPublishedBlogPosts = cache(
  async (params: BlogQueryParams): Promise<BlogPostListResponse> => {
    const cacheKey = [
      "blog-published-v1",
      String(params.locale || "en"),
      String(params.page || 1),
      String(params.limit || 20),
      String(params.category_id || "all"),
      String(params.tag_id || "all"),
      String(params.search || ""),
      String(params.is_featured ?? "any"),
      String(params.sort_by || "published_at"),
      String(params.sort_order || "desc"),
    ];
    return unstable_cache(
      () => fetchPublishedBlogPostsDirect(params),
      cacheKey,
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Get all blog posts (admin)
 */
export async function getAllBlogPosts(
  params: BlogQueryParams,
): Promise<BlogPostListResponse> {
  const {
    page = 1,
    limit = 20,
    search = "",
    status = "all",
    category_id,
    tag_id,
    locale = "en",
    is_featured,
    sort_by = "created_at",
    sort_order = "desc",
  } = params;

  let query = supabaseAdmin
    .from("blog_posts")
    .select(
      `
      *,
      translation:blog_post_translations!inner(
        id,
        title,
        slug,
        excerpt,
        content,
        meta_description,
        meta_keywords,
        locale
      ),
      categories:blog_post_categories(
        category:blog_categories(
          id,
          slug,
          icon,
          color,
          translations:blog_category_translations(name, description, locale)
        )
      ),
      tags:blog_post_tags(
        tag:blog_tags(
          id,
          slug,
          translations:blog_tag_translations(name, locale)
        )
      ),
      author:blog_authors(
        id,
        name,
        bio,
        avatar_url,
        role,
        social_links
      )
    `,
      { count: "exact" },
    )
    .eq("translation.locale", locale);

  // Apply filters
  if (status !== "all") {
    query = query.eq("status", status);
  }

  if (search) {
    query = query.or(
      `translation.title.ilike.%${search}%,translation.slug.ilike.%${search}%`,
    );
  }

  if (category_id && category_id !== "all") {
    const { data: catPosts } = await supabaseAdmin
      .from("blog_post_categories")
      .select("post_id")
      .eq("category_id", category_id);
    const postIds = catPosts?.map((p: any) => p.post_id) || [];
    if (postIds.length > 0) {
      query = query.in("id", postIds);
    } else {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    }
  }

  if (tag_id && tag_id !== "all") {
    const { data: tagPosts } = await supabaseAdmin
      .from("blog_post_tags")
      .select("post_id")
      .eq("tag_id", tag_id);
    const postIds = tagPosts?.map((p: any) => p.post_id) || [];
    if (postIds.length > 0) {
      query = query.in("id", postIds);
    } else {
      query = query.eq("id", "00000000-0000-0000-0000-000000000000");
    }
  }

  if (typeof is_featured === "boolean") {
    query = query.eq("is_featured", is_featured);
  }

  // Sorting
  query = query.order(sort_by, { ascending: sort_order === "asc" });

  // Pagination
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) {
    console.error("Error fetching all blog posts:", error);
    throw new Error("Failed to fetch blog posts");
  }

  // Transform array translations to objects and filter by locale
  const transformedPosts = (data || []).map((post: any) => ({
    ...post,
    translation: Array.isArray(post.translation)
      ? post.translation[0]
      : post.translation,
    categories: (post.categories || [])
      .filter((cat: any) => cat.category)
      .map((cat: any) => ({
        ...cat,
        category: {
          ...cat.category,
          translation: Array.isArray(cat.category.translations)
            ? cat.category.translations.find((t: any) => t.locale === locale) ||
              cat.category.translations[0]
            : cat.category.translations,
        },
      })),
    tags: (post.tags || [])
      .filter((tag: any) => tag.tag)
      .map((tag: any) => ({
        ...tag,
        tag: {
          ...tag.tag,
          translation: Array.isArray(tag.tag.translations)
            ? tag.tag.translations.find((t: any) => t.locale === locale) ||
              tag.tag.translations[0]
            : tag.tag.translations,
        },
      })),
  }));

  return {
    posts: transformedPosts as unknown as BlogPostWithRelations[],
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  };
}

/**
 * Get blog post by slug
 */
const fetchBlogPostBySlugDirect = async (
  slug: string,
  locale: Locale = "en",
): Promise<BlogPostWithRelations | null> => {
  let { data, error } = await supabaseAdmin
    .from("blog_posts")
    .select(
      `
      *,
      translation:blog_post_translations!inner(
        id,
        title,
        slug,
        excerpt,
        content,
        meta_description,
        meta_keywords,
        locale
      ),
      categories:blog_post_categories(
        category:blog_categories(
          id,
          slug,
          icon,
          color,
          translations:blog_category_translations(name, description, locale)
        )
      ),
      tags:blog_post_tags(
        tag:blog_tags(
          id,
          slug,
          translations:blog_tag_translations(name, locale)
        )
      ),
      author:blog_authors(
        id,
        name,
        bio,
        avatar_url,
        role,
        social_links
      )
    `,
    )
    .eq("status", "published")
    .eq("translation.slug", slug)
    .eq("translation.locale", locale)
    .maybeSingle();

  if (error) {
    console.error("Error fetching blog post by slug:", error);
    return null;
  }

  if (!data) {
    // Cross-locale lookup: check if the slug belongs to this post in any other locale
    const { data: crossTrans } = await supabaseAdmin
      .from("blog_post_translations")
      .select("post_id")
      .eq("slug", slug)
      .maybeSingle();

    if (crossTrans?.post_id) {
      // Try fetching the post with the current requested locale first
      const { data: postInLocale } = await supabaseAdmin
        .from("blog_posts")
        .select(
          `
          *,
          translation:blog_post_translations!inner(
            id,
            title,
            slug,
            excerpt,
            content,
            meta_description,
            meta_keywords,
            locale
          ),
          categories:blog_post_categories(
            category:blog_categories(
              id,
              slug,
              icon,
              color,
              translations:blog_category_translations(name, description, locale)
            )
          ),
          tags:blog_post_tags(
            tag:blog_tags(
              id,
              slug,
              translations:blog_tag_translations(name, locale)
            )
          ),
          author:blog_authors(
            id,
            name,
            bio,
            avatar_url,
            role,
            social_links
          )
        `,
        )
        .eq("id", crossTrans.post_id)
        .eq("status", "published")
        .eq("translation.locale", locale)
        .maybeSingle();

      if (postInLocale) {
        data = postInLocale;
      }
    }
  }

  if (!data) return null;

  // Transform array translations to objects and filter by locale
  const transformedPost = {
    ...data,
    featured_image: data.featured_image
      ? toStorageProxyPath(data.featured_image)
      : data.featured_image,
    author: data.author
      ? {
          ...data.author,
          avatar_url: data.author.avatar_url
            ? toStorageProxyPath(data.author.avatar_url)
            : data.author.avatar_url,
        }
      : data.author,
    translation: Array.isArray(data.translation)
      ? data.translation[0]
      : data.translation,
    categories: (data.categories || [])
      .filter((cat: any) => cat.category)
      .map((cat: any) => ({
        ...cat,
        category: {
          ...cat.category,
          translation: Array.isArray(cat.category.translations)
            ? cat.category.translations.find((t: any) => t.locale === locale) ||
              cat.category.translations[0]
            : cat.category.translations,
        },
      })),
    tags: (data.tags || [])
      .filter((tag: any) => tag.tag)
      .map((tag: any) => ({
        ...tag,
        tag: {
          ...tag.tag,
          translation: Array.isArray(tag.tag.translations)
            ? tag.tag.translations.find((t: any) => t.locale === locale) ||
              tag.tag.translations[0]
            : tag.tag.translations,
        },
      })),
  };

  return transformedPost as unknown as BlogPostWithRelations;
};

export const getBlogPostBySlug = cache(
  async (
    slug: string,
    locale: Locale = "en",
  ): Promise<BlogPostWithRelations | null> => {
    return unstable_cache(
      () => fetchBlogPostBySlugDirect(slug, locale),
      ["blog-post-slug-v1", locale, slug],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Attempts to salvage a 404 by checking if the slug belongs to another locale,
 * and if so, returns the slug for the requested target locale.
 */
export async function getSalvagedBlogSlug(
  alienSlug: string,
  targetLocale: string,
): Promise<string | null> {
  // First, find the published post_id this alien slug belongs to
  const { data: alienTrans, error: alienError } = await supabaseAdmin
    .from("blog_post_translations")
    .select("post_id, post:blog_posts!inner(status)")
    .eq("slug", alienSlug)
    .eq("post.status", "published")
    .limit(1)
    .maybeSingle();

  if (alienError || !alienTrans?.post_id) {
    return null;
  }

  // Now, find the slug for the target locale for this post_id
  const { data: targetTrans, error: targetError } = await supabaseAdmin
    .from("blog_post_translations")
    .select("slug")
    .eq("post_id", alienTrans.post_id)
    .eq("locale", targetLocale)
    .limit(1)
    .maybeSingle();

  if (targetError || !targetTrans?.slug || targetTrans.slug === alienSlug) {
    return null;
  }

  return targetTrans.slug;
}

/**
 * Counts published blog posts per locale (optionally filtered by categoryId)
 * so pagination and hreflang never emit links to 404 or empty/noindex locale pages.
 */
export const getPublishedBlogPostCountsByLocale = cache(
  async (categoryId?: string): Promise<Record<string, number>> => {
    return unstable_cache(
      async () => {
        const counts: Record<string, number> = {};
        if (!supabaseAdmin) return counts;

        let postIdFilter: string[] | null = null;
        if (categoryId) {
          const { data: catPosts } = await supabaseAdmin
            .from("blog_post_categories")
            .select("post_id")
            .eq("category_id", categoryId);
          const ids = (catPosts || []).map(
            (row: { post_id: string }) => row.post_id,
          );
          if (ids.length === 0) return counts;
          postIdFilter = ids;
        }

        let query = supabaseAdmin
          .from("blog_post_translations")
          .select(
            "locale, content, post:blog_posts!inner(status, published_at)",
          )
          .eq("post.status", "published")
          .not("post.published_at", "is", null)
          .limit(5000);

        if (postIdFilter) {
          query = query.in("post_id", postIdFilter);
        }

        const { data, error } = await query;
        if (error || !data) return counts;

        const activeLocales = new Set<string>(routing.locales);
        for (const row of data as Array<{
          locale?: string;
          content?: string | null;
        }>) {
          if (
            row.locale &&
            activeLocales.has(row.locale) &&
            isIndexableBlogTranslation(row.locale, row.content)
          ) {
            counts[row.locale] = (counts[row.locale] || 0) + 1;
          }
        }
        return counts;
      },
      ["blog-counts-by-locale-v1", categoryId || "all"],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Get blog post by ID
 */
export const getBlogPostById = cache(
  async (
    id: string,
    locale: Locale = "en",
  ): Promise<BlogPostWithRelations | null> => {
    const { data, error } = await supabaseAdmin
      .from("blog_posts")
      .select(
        `
      *,
      translation:blog_post_translations!inner(
        id,
        title,
        slug,
        excerpt,
        content,
        locale
      ),
      categories:blog_post_categories(
        category:blog_categories(
          id,
          slug,
          icon,
          color,
          translations:blog_category_translations(name, description, locale)
        )
      ),
      tags:blog_post_tags(
        tag:blog_tags(
          id,
          slug,
          translations:blog_tag_translations(name, locale)
        )
      ),
      author:blog_authors(
        id,
        name,
        bio,
        avatar_url,
        role,
        social_links
      )
    `,
      )
      .eq("id", id)
      .eq("translation.locale", locale)
      .single();

    if (error) {
      console.error("Error fetching blog post by ID:", error);
      return null;
    }

    // Transform array translations to objects
    const transformedPost = {
      ...data,
      translation: Array.isArray(data.translation)
        ? data.translation[0]
        : data.translation,
      categories: (data.categories || [])
        .filter((cat: any) => cat.category)
        .map((cat: any) => ({
          ...cat,
          category: {
            ...cat.category,
            translation: Array.isArray(cat.category.translations)
              ? cat.category.translations.find(
                  (t: any) => t.locale === locale,
                ) || cat.category.translations[0]
              : cat.category.translations,
          },
        })),
      tags: (data.tags || [])
        .filter((tag: any) => tag.tag)
        .map((tag: any) => ({
          ...tag,
          tag: {
            ...tag.tag,
            translation: Array.isArray(tag.tag.translations)
              ? tag.tag.translations.find((t: any) => t.locale === locale) ||
                tag.tag.translations[0]
              : tag.tag.translations,
          },
        })),
    };

    return transformedPost as unknown as BlogPostWithRelations;
  },
);

/**
 * Get blog post by ID with ALL translations (for editing)
 */
const fetchBlogPostByIdWithAllTranslationsDirect = async (
  id: string,
): Promise<BlogPostWithAllTranslations | null> => {
  const { data, error } = await supabaseAdmin
    .from("blog_posts")
    .select(
      `
      *,
      translations:blog_post_translations(
        id,
        post_id,
        locale,
        title,
        slug,
        excerpt,
        content,
        meta_description,
        meta_keywords,
        created_at,
        updated_at
      ),
      categories:blog_post_categories(
        category:blog_categories(
          id,
          slug,
          icon,
          color,
          translation:blog_category_translations!inner(name, description, locale)
        )
      ),
      tags:blog_post_tags(
        tag:blog_tags(
          id,
          slug,
          translation:blog_tag_translations!inner(name, locale)
        )
      ),
      author:blog_authors(
        id,
        name,
        bio,
        avatar_url,
        role,
        social_links
      )
    `,
    )
    .eq("id", id)
    .single();

  if (error) {
    console.error("Error fetching blog post with all translations:", error);
    return null;
  }

  // Transform translations array to locale-keyed object (6 active global locales)
  const translationsArray = data.translations || [];
  const translationsObj = {
    en: translationsArray.find((t: any) => t.locale === "en") || null,
    ru: translationsArray.find((t: any) => t.locale === "ru") || null,
    es: translationsArray.find((t: any) => t.locale === "es") || null,
    fr: translationsArray.find((t: any) => t.locale === "fr") || null,
    de: translationsArray.find((t: any) => t.locale === "de") || null,
    ro: translationsArray.find((t: any) => t.locale === "ro") || null,
  };

  // Transform categories and tags
  const transformedCategories = (data.categories || [])
    .filter((cat: any) => cat.category)
    .map((cat: any) => ({
      category: {
        ...cat.category,
        translation: Array.isArray(cat.category.translation)
          ? cat.category.translation[0]
          : cat.category.translation,
      },
    }));

  const transformedTags = (data.tags || [])
    .filter((tag: any) => tag.tag)
    .map((tag: any) => ({
      tag: {
        ...tag.tag,
        translation: Array.isArray(tag.tag.translation)
          ? tag.tag.translation[0]
          : tag.tag.translation,
      },
    }));

  const transformedPost = {
    ...data,
    translations: translationsObj,
    categories: transformedCategories,
    tags: transformedTags,
    author: data.author,
  };

  return transformedPost as unknown as BlogPostWithAllTranslations;
};

export const getBlogPostByIdWithAllTranslations = cache(
  async (id: string): Promise<BlogPostWithAllTranslations | null> => {
    return unstable_cache(
      () => fetchBlogPostByIdWithAllTranslationsDirect(id),
      ["blog-post-all-trans-v1", id],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Create blog post
 */
export async function createBlogPost(formData: any): Promise<BlogPost | null> {
  const {
    status,
    featured_image,
    published_at,
    is_featured,
    translations,
    category_ids,
    tag_ids,
    author_id,
  } = formData;

  // Calculate reading time from English content
  const readingTime = calculateReadingTime(translations.en.content);

  // Insert blog post
  const { data: post, error: postError } = await supabaseAdmin
    .from("blog_posts")
    .insert({
      status,
      featured_image,
      published_at:
        published_at ||
        (status === "published" ? new Date().toISOString() : null),
      is_featured,
      reading_time_minutes: readingTime.minutes,
      author_id: author_id || null,
    })
    .select()
    .single();

  if (postError) {
    console.error("Error creating blog post:", postError);
    throw new Error("Failed to create blog post");
  }

  // Generate English fallback slug
  const enSlug =
    translations.en?.slug ||
    generateSlugFromTitle(translations.en?.title || "") ||
    `post-${Date.now()}`;

  // Insert translations
  const translationInserts = Object.entries(translations).map(
    ([locale, translation]: [string, any]) => ({
      post_id: post.id,
      locale,
      slug:
        translation.slug ||
        generateSlugFromTitle(translation.title) ||
        (locale !== "en" ? enSlug : `post-${Date.now()}`),
      title: translation.title,
      excerpt: translation.excerpt || "",
      content: translation.content,
      meta_description: translation.meta_description || null,
      meta_keywords: translation.meta_keywords || [],
    }),
  );

  const { error: translationsError } = await supabaseAdmin
    .from("blog_post_translations")
    .insert(translationInserts);

  if (translationsError) {
    console.error("Error creating translations:", translationsError);
    // Rollback post creation
    await supabaseAdmin.from("blog_posts").delete().eq("id", post.id);
    throw new Error("Failed to create translations");
  }

  // Insert category relations
  if (category_ids && category_ids.length > 0) {
    const categoryInserts = category_ids.map((category_id: string) => ({
      post_id: post.id,
      category_id,
    }));

    const { error: categoriesError } = await supabaseAdmin
      .from("blog_post_categories")
      .insert(categoryInserts);

    if (categoriesError) {
      console.error("Error creating category relations:", categoriesError);
    }
  }

  // Insert tag relations
  if (tag_ids && tag_ids.length > 0) {
    const tagInserts = tag_ids.map((tag_id: string) => ({
      post_id: post.id,
      tag_id,
    }));

    const { error: tagsError } = await supabaseAdmin
      .from("blog_post_tags")
      .insert(tagInserts);

    if (tagsError) {
      console.error("Error creating tag relations:", tagsError);
    }
  }

  return post;
}

/**
 * Update blog post
 */
export async function updateBlogPost(
  id: string,
  formData: any,
): Promise<BlogPost | null> {
  const {
    status,
    featured_image,
    published_at,
    is_featured,
    translations,
    category_ids,
    tag_ids,
    author_id,
  } = formData;

  // Calculate reading time from English content
  const readingTime = translations?.en?.content
    ? calculateReadingTime(translations.en.content)
    : null;

  // Update blog post
  const updateData: any = {
    updated_at: new Date().toISOString(),
  };

  if (status !== undefined) updateData.status = status;
  if (featured_image !== undefined) updateData.featured_image = featured_image;
  if (published_at !== undefined) updateData.published_at = published_at;
  if (is_featured !== undefined) updateData.is_featured = is_featured;
  if (author_id !== undefined) updateData.author_id = author_id;
  if (readingTime) updateData.reading_time_minutes = readingTime.minutes;

  const { data: post, error: postError } = await supabaseAdmin
    .from("blog_posts")
    .update(updateData)
    .eq("id", id)
    .select()
    .single();

  if (postError) {
    console.error("Error updating blog post:", postError);
    throw new Error("Failed to update blog post");
  }

  // Update translations if provided
  if (translations) {
    const enSlug =
      translations.en?.slug ||
      generateSlugFromTitle(translations.en?.title || "") ||
      `post-${id}`;

    for (const [locale, translation] of Object.entries(translations)) {
      const translationData = translation as any;

      const { error: translationError } = await supabaseAdmin
        .from("blog_post_translations")
        .upsert(
          {
            post_id: id,
            locale,
            slug:
              translationData.slug ||
              generateSlugFromTitle(translationData.title) ||
              (locale !== "en" ? enSlug : `post-${id}`),
            title: translationData.title,
            excerpt: translationData.excerpt || "",
            content: translationData.content,
            meta_description: translationData.meta_description || null,
            meta_keywords: translationData.meta_keywords || [],
            updated_at: new Date().toISOString(),
          },
          { onConflict: "post_id,locale" },
        );

      if (translationError) {
        console.error(
          `Error updating translation for ${locale}:`,
          translationError,
        );
      }
    }
  }

  // Update category relations if provided
  if (category_ids) {
    // Delete existing relations
    await supabaseAdmin.from("blog_post_categories").delete().eq("post_id", id);

    // Insert new relations
    if (category_ids.length > 0) {
      const categoryInserts = category_ids.map((category_id: string) => ({
        post_id: id,
        category_id,
      }));

      await supabaseAdmin.from("blog_post_categories").insert(categoryInserts);
    }
  }

  // Update tag relations if provided
  if (tag_ids) {
    // Delete existing relations
    await supabaseAdmin.from("blog_post_tags").delete().eq("post_id", id);

    // Insert new relations
    if (tag_ids.length > 0) {
      const tagInserts = tag_ids.map((tag_id: string) => ({
        post_id: id,
        tag_id,
      }));

      await supabaseAdmin.from("blog_post_tags").insert(tagInserts);
    }
  }

  return post;
}

/**
 * Delete blog post
 */
export async function deleteBlogPost(id: string): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from("blog_posts")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting blog post:", error);
    return false;
  }

  return true;
}

/**
 * Increment view count
 */
export async function incrementViewCount(postId: string): Promise<void> {
  const { error } = await supabaseAdmin.rpc("increment_blog_views", {
    post_id: postId,
  });

  if (error) {
    // If RPC doesn't exist, fallback to manual increment
    const { data: post } = await supabaseAdmin
      .from("blog_posts")
      .select("views_count")
      .eq("id", postId)
      .single();

    if (post) {
      await supabaseAdmin
        .from("blog_posts")
        .update({ views_count: (post.views_count || 0) + 1 })
        .eq("id", postId);
    }
  }
}

// =============================================
// CATEGORIES
// =============================================

/**
 * Get all categories
 */
const fetchBlogCategoriesDirect = async (
  locale: Locale = "en",
): Promise<BlogCategoryListResponse> => {
  const { data, error } = await supabaseAdmin
    .from("blog_categories")
    .select(
      `
      *,
      translation:blog_category_translations!inner(name, description, locale)
    `,
    )
    .eq("translation.locale", locale)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Error fetching categories:", error);
    throw new Error("Failed to fetch categories");
  }

  // Transform array response to object
  const categories = (data || []).map((item: any) => ({
    ...item,
    translation: Array.isArray(item.translation)
      ? item.translation[0]
      : item.translation,
  }));

  return {
    categories: categories as BlogCategoryWithTranslation[],
  };
};

export const getBlogCategories = cache(
  async (locale: Locale = "en"): Promise<BlogCategoryListResponse> => {
    return unstable_cache(
      () => fetchBlogCategoriesDirect(locale),
      ["blog-categories-v1", locale],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Create category
 */
export async function createBlogCategory(
  formData: CategoryFormData,
): Promise<any> {
  const { slug, icon, color, sort_order, translations } = formData;

  // Insert category
  const { data: category, error: categoryError } = await supabaseAdmin
    .from("blog_categories")
    .insert({ slug, icon, color, sort_order })
    .select()
    .single();

  if (categoryError) {
    console.error("Error creating category:", categoryError);
    throw new Error("Failed to create category");
  }

  // Insert translations
  const translationInserts = Object.entries(translations).map(
    ([locale, translation]: [string, any]) => ({
      category_id: category.id,
      locale,
      name: translation.name,
      description: translation.description || "",
    }),
  );

  const { error: translationsError } = await supabaseAdmin
    .from("blog_category_translations")
    .insert(translationInserts);

  if (translationsError) {
    console.error("Error creating category translations:", translationsError);
    await supabaseAdmin.from("blog_categories").delete().eq("id", category.id);
    throw new Error("Failed to create category translations");
  }

  return category;
}

/**
 * Get category by ID
 */
export async function getBlogCategoryById(
  id: string,
  locale: Locale = "en",
): Promise<BlogCategoryWithTranslation | null> {
  const { data, error } = await supabaseAdmin
    .from("blog_categories")
    .select(
      `
      *,
      translation:blog_category_translations!inner(name, description, locale)
    `,
    )
    .eq("id", id)
    .eq("translation.locale", locale)
    .single();

  if (error) {
    console.error("Error fetching category:", error);
    return null;
  }

  return data as unknown as BlogCategoryWithTranslation;
}

/**
 * Get category by slug
 */
const fetchBlogCategoryBySlugDirect = async (
  slug: string,
  locale: Locale = "en",
): Promise<BlogCategoryWithTranslation | null> => {
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug).trim();
  } catch {}

  const { data, error } = await supabaseAdmin
    .from("blog_categories")
    .select(
      `
      *,
      translation:blog_category_translations!inner(name, description, locale)
    `,
    )
    .eq("slug", decodedSlug)
    .eq("translation.locale", locale)
    .maybeSingle();

  if (error) {
    console.error("Error fetching category by slug:", error);
    return null;
  }

  if (data) {
    // Transform array response to object matching getBlogTagBySlug & getBlogCategories
    const category = {
      ...data,
      translation: Array.isArray(data.translation)
        ? data.translation[0]
        : data.translation,
    };

    return category as unknown as BlogCategoryWithTranslation;
  }

  const targetSlug = generateSlugFromTitle(decodedSlug);
  const { data: allCategories, error: allError } = await supabaseAdmin
    .from("blog_categories")
    .select(
      `
      *,
      translations:blog_category_translations(name, description, locale)
    `,
    );

  if (allError || !allCategories) {
    if (allError) {
      console.error("Error fetching categories by localized slug:", allError);
    }
    return null;
  }

  const matched = allCategories.find((cat: any) => {
    if (cat.slug === decodedSlug) return true;
    const translationsList = Array.isArray(cat.translations)
      ? cat.translations
      : [];
    return translationsList.some(
      (t: any) =>
        t?.name &&
        (generateSlugFromTitle(t.name) === targetSlug ||
          t.name.toLowerCase().trim() === decodedSlug.toLowerCase()),
    );
  });

  if (!matched) {
    return null;
  }

  const translationsList = Array.isArray(matched.translations)
    ? matched.translations
    : [];
  const selectedTranslation =
    translationsList.find((t: any) => t.locale === locale) ||
    translationsList.find((t: any) => t.locale === "en") ||
    translationsList[0];

  if (!selectedTranslation) {
    return null;
  }

  const { translations: _translations, ...rest } = matched;
  return {
    ...rest,
    translation: selectedTranslation,
  } as unknown as BlogCategoryWithTranslation;
};

export const getBlogCategoryBySlug = cache(
  async (
    slug: string,
    locale: Locale = "en",
  ): Promise<BlogCategoryWithTranslation | null> => {
    return unstable_cache(
      () => fetchBlogCategoryBySlugDirect(slug, locale),
      ["blog-category-slug-v1", locale, slug],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Get category by ID with ALL translations (for editing)
 */
const fetchCategoryByIdWithAllTranslationsDirect = async (
  id: string,
): Promise<any> => {
  const { data, error } = await supabaseAdmin
    .from("blog_categories")
    .select(
      `
      *,
      translations:blog_category_translations(
        id,
        category_id,
        locale,
        name,
        description,
        created_at,
        updated_at
      )
    `,
    )
    .eq("id", id)
    .single();

  if (error) {
    console.error("Error fetching category with all translations:", error);
    return null;
  }

  // Transform translations array to locale-keyed object (6 active global locales)
  const translationsArray = data.translations || [];
  const translationsObj = {
    en: translationsArray.find((t: any) => t.locale === "en") || null,
    ru: translationsArray.find((t: any) => t.locale === "ru") || null,
    es: translationsArray.find((t: any) => t.locale === "es") || null,
    fr: translationsArray.find((t: any) => t.locale === "fr") || null,
    de: translationsArray.find((t: any) => t.locale === "de") || null,
    ro: translationsArray.find((t: any) => t.locale === "ro") || null,
  };

  return {
    ...data,
    translations: translationsObj,
  };
};

export const getCategoryByIdWithAllTranslations = cache(
  async (id: string): Promise<any> => {
    return unstable_cache(
      () => fetchCategoryByIdWithAllTranslationsDirect(id),
      ["blog-category-all-trans-v1", id],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Update category
 */
export async function updateBlogCategory(
  id: string,
  formData: Partial<CategoryFormData>,
): Promise<any> {
  const { slug, icon, color, sort_order, translations } = formData;

  // Update category base data
  const updateData: any = {};
  if (slug !== undefined) updateData.slug = slug;
  if (icon !== undefined) updateData.icon = icon;
  if (color !== undefined) updateData.color = color;
  if (sort_order !== undefined) updateData.sort_order = sort_order;

  if (Object.keys(updateData).length > 0) {
    const { error: categoryError } = await supabaseAdmin
      .from("blog_categories")
      .update(updateData)
      .eq("id", id);

    if (categoryError) {
      console.error("Error updating category:", categoryError);
      throw new Error("Failed to update category");
    }
  }

  // Update translations if provided
  if (translations) {
    for (const [locale, translation] of Object.entries(translations)) {
      const { error: translationError } = await supabaseAdmin
        .from("blog_category_translations")
        .upsert(
          {
            category_id: id,
            locale,
            name: translation.name,
            description: translation.description || "",
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "category_id,locale",
          },
        );

      if (translationError) {
        console.error("Error updating category translation:", translationError);
        throw new Error(`Failed to update translation for locale: ${locale}`);
      }
    }
  }

  return await getBlogCategoryById(id);
}

/**
 * Delete category
 */
export async function deleteBlogCategory(id: string): Promise<void> {
  // First delete translations (foreign key constraint)
  const { error: translationsError } = await supabaseAdmin
    .from("blog_category_translations")
    .delete()
    .eq("category_id", id);

  if (translationsError) {
    console.error("Error deleting category translations:", translationsError);
    throw new Error("Failed to delete category translations");
  }

  // Then delete category
  const { error: categoryError } = await supabaseAdmin
    .from("blog_categories")
    .delete()
    .eq("id", id);

  if (categoryError) {
    console.error("Error deleting category:", categoryError);
    throw new Error("Failed to delete category");
  }
}

// =============================================
// TAGS
// =============================================

/**
 * Get all tags
 */
export async function getBlogTags(
  locale: Locale = "en",
): Promise<BlogTagListResponse> {
  const { data, error } = await supabaseAdmin
    .from("blog_tags")
    .select(
      `
      *,
      translation:blog_tag_translations!inner(name, locale)
    `,
    )
    .eq("translation.locale", locale)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching tags:", error);
    throw new Error("Failed to fetch tags");
  }

  // Transform array response to object
  const tags = (data || []).map((item: any) => ({
    ...item,
    translation: Array.isArray(item.translation)
      ? item.translation[0]
      : item.translation,
  }));

  return {
    tags: tags as BlogTagWithTranslation[],
  };
}

/**
 * Create tag
 */
export async function createBlogTag(formData: TagFormData): Promise<any> {
  const { slug, translations } = formData;

  // Insert tag
  const { data: tag, error: tagError } = await supabaseAdmin
    .from("blog_tags")
    .insert({ slug })
    .select()
    .single();

  if (tagError) {
    console.error("Error creating tag:", tagError);
    throw new Error("Failed to create tag");
  }

  // Insert translations
  const translationInserts = Object.entries(translations).map(
    ([locale, translation]: [string, any]) => ({
      tag_id: tag.id,
      locale,
      name: translation.name,
    }),
  );

  const { error: translationsError } = await supabaseAdmin
    .from("blog_tag_translations")
    .insert(translationInserts);

  if (translationsError) {
    console.error("Error creating tag translations:", translationsError);
    await supabaseAdmin.from("blog_tags").delete().eq("id", tag.id);
    throw new Error("Failed to create tag translations");
  }

  return tag;
}

/**
 * Get tag by ID
 */
export async function getBlogTagById(
  id: string,
  locale: Locale = "en",
): Promise<BlogTagWithTranslation | null> {
  const { data, error } = await supabaseAdmin
    .from("blog_tags")
    .select(
      `
      *,
      translation:blog_tag_translations!inner(name, locale)
    `,
    )
    .eq("id", id)
    .eq("translation.locale", locale)
    .single();

  if (error) {
    console.error("Error fetching tag:", error);
    return null;
  }

  // Transform array to object
  const tag = {
    ...data,
    translation: Array.isArray(data.translation)
      ? data.translation[0]
      : data.translation,
  };

  return tag as BlogTagWithTranslation;
}

/**
 * Get tag by slug
 */
const fetchBlogTagBySlugDirect = async (
  slug: string,
  locale: Locale = "en",
): Promise<BlogTagWithTranslation | null> => {
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug).trim();
  } catch {}

  const { data, error } = await supabaseAdmin
    .from("blog_tags")
    .select(
      `
      *,
      translation:blog_tag_translations!inner(name, locale)
    `,
    )
    .eq("slug", decodedSlug)
    .eq("translation.locale", locale)
    .maybeSingle();

  if (error) {
    console.error("Error fetching tag by slug:", error);
    return null;
  }

  if (data) {
    // Transform array to object
    const tag = {
      ...data,
      translation: Array.isArray(data.translation)
        ? data.translation[0]
        : data.translation,
    };

    return tag as BlogTagWithTranslation;
  }

  const targetSlug = generateSlugFromTitle(decodedSlug);
  const { data: allTags, error: allError } = await supabaseAdmin
    .from("blog_tags")
    .select(
      `
      *,
      translations:blog_tag_translations(name, locale)
    `,
    );

  if (allError || !allTags) {
    if (allError) {
      console.error("Error fetching tags by localized slug:", allError);
    }
    return null;
  }

  const matched = allTags.find((tagItem: any) => {
    if (tagItem.slug === decodedSlug) return true;
    const translationsList = Array.isArray(tagItem.translations)
      ? tagItem.translations
      : [];
    return translationsList.some(
      (t: any) =>
        t?.name &&
        (generateSlugFromTitle(t.name) === targetSlug ||
          t.name.toLowerCase().trim() === decodedSlug.toLowerCase()),
    );
  });

  if (!matched) {
    return null;
  }

  const translationsList = Array.isArray(matched.translations)
    ? matched.translations
    : [];
  const selectedTranslation =
    translationsList.find((t: any) => t.locale === locale) ||
    translationsList.find((t: any) => t.locale === "en") ||
    translationsList[0];

  if (!selectedTranslation) {
    return null;
  }

  const { translations: _translations, ...rest } = matched;
  return {
    ...rest,
    translation: selectedTranslation,
  } as BlogTagWithTranslation;
};

export const getBlogTagBySlug = cache(
  async (
    slug: string,
    locale: Locale = "en",
  ): Promise<BlogTagWithTranslation | null> => {
    return unstable_cache(
      () => fetchBlogTagBySlugDirect(slug, locale),
      ["blog-tag-slug-v1", locale, slug],
      { revalidate: 3600, tags: ["blog"] },
    )();
  },
);

/**
 * Get tag by ID with ALL translations (for editing)
 */
export async function getTagByIdWithAllTranslations(id: string): Promise<any> {
  const { data, error } = await supabaseAdmin
    .from("blog_tags")
    .select(
      `
      *,
      translations:blog_tag_translations(
        id,
        tag_id,
        locale,
        name,
        created_at,
        updated_at
      )
    `,
    )
    .eq("id", id)
    .single();

  if (error) {
    console.error("Error fetching tag with all translations:", error);
    return null;
  }

  // Transform translations array to locale-keyed object (6 active global locales)
  const translationsArray = data.translations || [];
  const translationsObj = {
    en: translationsArray.find((t: any) => t.locale === "en") || null,
    ru: translationsArray.find((t: any) => t.locale === "ru") || null,
    es: translationsArray.find((t: any) => t.locale === "es") || null,
    fr: translationsArray.find((t: any) => t.locale === "fr") || null,
    de: translationsArray.find((t: any) => t.locale === "de") || null,
    ro: translationsArray.find((t: any) => t.locale === "ro") || null,
  };

  return {
    ...data,
    translations: translationsObj,
  };
}

/**
 * Update tag
 */
export async function updateBlogTag(
  id: string,
  formData: Partial<TagFormData>,
): Promise<any> {
  const { slug, translations } = formData;

  // Update tag base data
  if (slug !== undefined) {
    const { error: tagError } = await supabaseAdmin
      .from("blog_tags")
      .update({ slug })
      .eq("id", id);

    if (tagError) {
      console.error("Error updating tag:", tagError);
      throw new Error("Failed to update tag");
    }
  }

  // Update translations if provided
  if (translations) {
    for (const [locale, translation] of Object.entries(translations)) {
      const { error: translationError } = await supabaseAdmin
        .from("blog_tag_translations")
        .upsert(
          {
            tag_id: id,
            locale,
            name: translation.name,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "tag_id,locale",
          },
        );

      if (translationError) {
        console.error("Error updating tag translation:", translationError);
        throw new Error(`Failed to update translation for locale: ${locale}`);
      }
    }
  }

  return await getBlogTagById(id);
}

/**
 * Delete tag
 */
export async function deleteBlogTag(id: string): Promise<void> {
  // First delete translations (foreign key constraint)
  const { error: translationsError } = await supabaseAdmin
    .from("blog_tag_translations")
    .delete()
    .eq("tag_id", id);

  if (translationsError) {
    console.error("Error deleting tag translations:", translationsError);
    throw new Error("Failed to delete tag translations");
  }

  // Then delete tag
  const { error: tagError } = await supabaseAdmin
    .from("blog_tags")
    .delete()
    .eq("id", id);

  if (tagError) {
    console.error("Error deleting tag:", tagError);
    throw new Error("Failed to delete tag");
  }
}

// =============================================
// HELPERS
// =============================================

/**
 * Get all published post slugs (for generateStaticParams)
 */
export async function getAllPublishedSlugs(): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("blog_post_translations")
    .select("slug, blog_posts!inner(status)")
    .eq("blog_posts.status", "published");

  if (error) {
    console.error("Error fetching slugs:", error);
    return [];
  }

  return data.map((t: any) => t.slug);
}

/**
 * Check if slug is unique
 */
export async function isSlugUnique(
  slug: string,
  excludeId?: string,
): Promise<boolean> {
  let query = supabaseAdmin
    .from("blog_post_translations")
    .select("post_id")
    .eq("slug", slug);

  if (excludeId) {
    query = query.neq("post_id", excludeId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error checking slug uniqueness:", error);
    return false;
  }

  return !data || data.length === 0;
}

/**
 * Get all authors
 */
export async function getAllAuthors() {
  const { data, error } = await supabaseAdmin
    .from("blog_authors")
    .select("*")
    .order("name");

  if (error) {
    console.error("Error fetching authors:", error);
    return [];
  }

  return data;
}
