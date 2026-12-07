import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { listAllRiskFindings } from "@/lib/data/repository";
import { handleApiError, unauthorizedResponse } from "@/lib/api/responses";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const findings = await listAllRiskFindings(user.id);
    return NextResponse.json({ data: findings });
  } catch (err) {
    return handleApiError(err);
  }
}
