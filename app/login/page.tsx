import React, { Suspense } from "react";
import { redirect } from "next/navigation";

async function LoginRedirectInner({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  const target = safeNext
    ? `/sign-in?redirect_url=${encodeURIComponent(safeNext)}`
    : "/sign-in";
  redirect(target);
  return null;
}

export default function LoginRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f3f4ef]" />}>
      <LoginRedirectInner searchParams={searchParams} />
    </Suspense>
  );
}
