import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { JudgeGuestButton } from "@/components/auth/JudgeGuestButton";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f3f4ef] p-4 py-8">
      <Suspense fallback={null}>
        <JudgeGuestButton />
      </Suspense>
      <Suspense fallback={<div className="text-xs uppercase tracking-widest text-[#696a65]">Loading sign up...</div>}>
        <SignUp />
      </Suspense>
    </div>
  );
}
