import { cookies, headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
}

export const DEMO_USER: AuthenticatedUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "procurement@quotewise.demo",
  fullName: "Alex Morgan (Demo)",
  isDemo: true,
};

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!isSupabaseConfigured()) {
    const headerStore = await headers();
    const cookieStore = await cookies();
    if (
      headerStore.get("x-quotewise-auth") === "none" ||
      cookieStore.get("quotewise_demo_auth")?.value === "signed_out"
    ) {
      return null;
    }
    return DEMO_USER;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email ?? "user@quotewise.app",
    fullName:
      (user.user_metadata?.full_name as string | undefined) ??
      user.email ??
      "Procurement User",
    isDemo: false,
  };
}
