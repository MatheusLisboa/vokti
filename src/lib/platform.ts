import { createClient } from "@/lib/supabase/client";

export async function isPlatformAdmin(userId?: string): Promise<boolean> {
  const supabase = createClient();

  if (userId) {
    const { data, error } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    return !error && !!data;
  }

  const { data, error } = await supabase.rpc("is_platform_admin");
  if (!error && typeof data === "boolean") return data;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: row } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return !!row;
}
