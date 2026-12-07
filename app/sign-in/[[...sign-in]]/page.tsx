import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f3f4ef] p-4">
      <Suspense fallback={<div className="text-xs uppercase tracking-widest text-[#696a65]">Loading sign in...</div>}>
        <SignIn />
      </Suspense>
    </div>
  );
}
