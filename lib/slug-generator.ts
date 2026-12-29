/**
 * Generates a URL-friendly slug from a title while strictly preserving native Unicode characters.
 * Perfect for local use in Russian (Cyrillic) and Latin-script languages.
 */
export function generateNativeSlug(title?: string | null): string {
  if (!title) return "";

  return (
    title
      .toLowerCase()
      .trim()
      // \p{L} matches any kind of letter from any language
      // \p{N} matches any kind of numeric character
      // \s matches whitespace
      // - matches hyphen
      // We remove anything that is NOT a letter, number, space, or hyphen
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      // Replace 1 or more spaces with a single hyphen
      .replace(/\s+/g, "-")
      // Replace multiple consecutive hyphens with a single hyphen
      .replace(/-+/g, "-")
      // Strip leading and trailing hyphens to ensure clean canonical URLs
      .replace(/^-+|-+$/g, "")
  );
}

/**
 * Resolves a package or location's canonical URL segment for a locale.
 * Prefers the immutable DB `localized_slugs[locale]` column so editing titles
 * never breaks indexed URLs; falls back to generating a native slug from title.
 */
export function resolveEntityLocalizedSlug(
  entity: {
    slug: string;
    localized_slugs?: Record<string, string | undefined> | null;
    title?: Record<string, string | undefined> | null;
  },
  locale: string,
): string {
  const fixed = entity.localized_slugs?.[locale]?.trim();
  if (fixed) return fixed;
  const localTitle = entity.title?.[locale];
  return (localTitle && generateNativeSlug(localTitle)) || entity.slug;
}

/**
 * Temporary alias to support older refs.
 * @deprecated Use generateNativeSlug going forward.
 */
export function generateSlugFromTitle(title?: string | null): string {
  return generateNativeSlug(title);
}

/**
 * Temporary alias to support older refs.
 * @deprecated Use generateNativeSlug going forward.
 */
export async function generateSlugFromTitleAsync(
  title?: string | null,
): Promise<string> {
  return generateNativeSlug(title);
}
