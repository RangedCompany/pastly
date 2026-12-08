"use server";

import { getIdentity } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isThemePreference, type ThemePreference } from "@/lib/theme";

export async function saveThemePreference(preference: ThemePreference) {
  if (!isThemePreference(preference)) return false;
  const user = await getIdentity();
  if (!user) return false;

  const supabase = await createClient();
  const { error } = await supabase.from("user_preferences").upsert({
    user_id: user.id,
    theme: preference,
  }, { onConflict: "user_id" });
  return !error;
}
