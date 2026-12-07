import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isDemoMode, isGeminiConfigured, isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  const user = await getAuthenticatedUser();
  return NextResponse.json({
    data: {
      authenticated: Boolean(user),
      user,
      supabaseConfigured: isSupabaseConfigured(),
      geminiConfigured: isGeminiConfigured(),
      demoMode: isDemoMode(),
    },
  });
}
