import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { createPurchaseRequest, listPurchaseRequests } from "@/lib/data/repository";
import { CreatePurchaseRequestSchema } from "@/lib/types/domain";
import { handleApiError, unauthorizedResponse } from "@/lib/api/responses";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const items = await listPurchaseRequests(user.id);
    return NextResponse.json({ data: items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const body = await request.json();
    const parsed = CreatePurchaseRequestSchema.parse(body);

    const referenceCode =
      parsed.reference_code?.trim() ||
      `PR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const created = await createPurchaseRequest(user.id, {
      title: parsed.title.trim(),
      reference_code: referenceCode,
      department: parsed.department ?? null,
      budget_amount: parsed.budget_amount ?? null,
      currency: parsed.currency,
      required_quantity: parsed.required_quantity,
      target_delivery_date: parsed.target_delivery_date ?? null,
      specifications: parsed.specifications ?? null,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
