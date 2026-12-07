import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { findOrCreateSupplier, listSuppliers } from "@/lib/data/repository";
import { handleApiError, unauthorizedResponse } from "@/lib/api/responses";

const CreateSupplierSchema = z.object({
  name: z.string().min(2).max(150),
  contact_name: z.string().max(150).optional().nullable(),
  contact_email: z.string().email().optional().nullable().or(z.literal("")),
  country: z.string().max(80).optional().nullable(),
});

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const suppliers = await listSuppliers(user.id);
    return NextResponse.json({ data: suppliers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return unauthorizedResponse();

    const body = await request.json();
    const parsed = CreateSupplierSchema.parse(body);

    const supplier = await findOrCreateSupplier(user.id, parsed.name, {
      contact_name: parsed.contact_name ?? null,
      contact_email: parsed.contact_email || null,
      country: parsed.country ?? null,
    });

    return NextResponse.json({ data: supplier }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
