"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getServerUser, isServerAdmin } from "@/lib/auth-server";

/**
 * Revalidates cached location data and public location pages immediately
 * after an admin creates, updates, or deletes a location.
 */
export async function revalidateLocationsCacheAction(): Promise<{
  ok: boolean;
}> {
  const user = await getServerUser();
  if (!user || !(await isServerAdmin(user.email))) {
    return { ok: false };
  }

  revalidateTag("locations", "max");
  revalidatePath("/[locale]", "layout");
  revalidatePath("/llms.txt");
  revalidatePath("/sitemap.xml");
  return { ok: true };
}
