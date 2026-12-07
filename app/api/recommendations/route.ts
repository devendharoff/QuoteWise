import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { listAllRecommendations } from "@/lib/data/repository";
import { handleApiError, unauthorizedResponse } from "@/lib/api/responses";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const recs = await listAllRecommendations(user.id);
    return NextResponse.json({ data: recs });
  } catch (err) {
    return handleApiError(err);
  }
}
