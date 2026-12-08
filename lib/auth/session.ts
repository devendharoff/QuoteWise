import { cookies } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
}

export const DEMO_USER: AuthenticatedUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "judge@quotewise.demo",
  fullName: "Judge (Guest Demo)",
  isDemo: true,
};

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const { userId } = await auth();
  if (userId) {
    const user = await currentUser();
    const primaryEmail =
      user?.primaryEmailAddress?.emailAddress ??
      user?.emailAddresses[0]?.emailAddress ??
      "user@quotewise.app";
    const fullName =
      user?.fullName ??
      ([user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
        primaryEmail ||
        "Procurement User");

    return {
      id: userId,
      email: primaryEmail,
      fullName,
      isDemo: false,
    };
  }

  const cookieStore = await cookies();
  if (cookieStore.get("quotewise_demo_session")?.value === "active") {
    return DEMO_USER;
  }

  return null;
}
