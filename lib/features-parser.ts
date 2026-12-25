const NON_DELIVERABLE_WORDS =
  /\b(photoshoot|photoshoots|photographer|photographers|photography|fotoshooting|fotoshootings|fotograf|fotografen|photographe|photographie|fotógrafo|fotografía|фотограф\w*|фотосесс\w*)\b/gi;

const DELIVERABLE_KEYWORDS = [
  "photo",
  "portrait",
  "foto",
  "bild",
  "imagen",
  "imágen",
  "картинк",
  "снимк",
  "фото",
  "صورة",
  "image",
  "kare",
  "retouch",
  "edit",
  "bearbeit",
  "обработ",
];

const EXCLUDED_NUMBER_CONTEXT =
  /(?:[€$£]\s*\d+|\b\d+(?:\.\d+)?\s*(?:-|\s)?\s*(?:min|mins|minute|minutes|minuten|minutos|minut|hour|hours|hr|hrs|stunde|stunden|heure|heures|hora|horas|час\w*|ore|h\b|day|days|location|locations|stop|stops|reel|reels|video|videos|dress|dresses|gown|gowns|outfit|outfits|kaftan|look|looks|person|people|year|years)\b|\b(?:19|20)\d{2}\b)/gi;

export function extractPhotosCount(features: string[]): number {
  if (!features || !Array.isArray(features) || features.length === 0) return 15;

  for (const feature of features) {
    // Strip words like "photoshoot" and "photographer" so they don't falsely match "photo"
    const cleanedForKeywords = feature.replace(NON_DELIVERABLE_WORDS, " ");
    const lower = cleanedForKeywords.toLowerCase();

    if (!DELIVERABLE_KEYWORDS.some((kw) => lower.includes(kw))) {
      continue;
    }

    // Remove durations, prices, years, and non-photo counts (e.g. "30-Minute", "€0", "2 Locations", "2011")
    const stripped = cleanedForKeywords.replace(EXCLUDED_NUMBER_CONTEXT, " ");
    const match = stripped.match(/\b(\d+)\+?\b/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > 0) return parsed;
    }
  }

  return 15; // default fallback
}
