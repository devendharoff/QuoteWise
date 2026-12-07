import { auth, currentUser } from "@clerk/nextjs/server";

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
  const { userId } = await auth();
  if (!userId) {
    return null;
  }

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
