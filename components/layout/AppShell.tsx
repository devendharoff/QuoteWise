"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { fetchAppStatus } from "@/lib/api/client";

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guestAllowed, setGuestAllowed] = useState(false);
  const [guestChecked, setGuestChecked] = useState(false);
  const [profile, setProfile] = useState({
    userName: "Alex Morgan",
    workspaceName: "Acme Procurement",
  });

  useEffect(() => {
    try {
      const savedCollapsed = localStorage.getItem("qw_sidebar_collapsed");
      if (savedCollapsed === "true") setCollapsed(true);

      const savedSettings = localStorage.getItem("qw_user_settings");
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        setProfile({
          userName: parsed.fullName || "Alex Morgan",
          workspaceName: parsed.workspaceName || "Acme Procurement",
        });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (user) {
      setProfile((prev) => ({
        ...prev,
        userName: user.fullName || user.primaryEmailAddress?.emailAddress || prev.userName,
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) {
      setGuestChecked(true);
      return;
    }

    let active = true;
    fetchAppStatus()
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.user?.isDemo) {
          setGuestAllowed(true);
          setProfile((prev) => ({
            ...prev,
            userName: res.user?.fullName || "Judge (Guest Demo)",
          }));
          setGuestChecked(true);
        } else {
          const currentPath =
            typeof window !== "undefined" ? window.location.pathname : "/dashboard";
          router.replace(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
        }
      })
      .catch(() => {
        if (active) {
          const currentPath =
            typeof window !== "undefined" ? window.location.pathname : "/dashboard";
          router.replace(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
        }
      });

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, router]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("qw_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (!isLoaded || (!isSignedIn && (!guestChecked || !guestAllowed))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f4ef] text-xs font-medium uppercase tracking-widest text-[#696a65]">
        Verifying session...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#f3f4ef] text-[#0e0e0e]">
      <Suspense fallback={<aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-white" />}>
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          userName={profile.userName}
          workspaceName={profile.workspaceName}
        />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<header className="h-28 border-b border-slate-200 bg-white" />}>
          <Header
            title={title}
            subtitle={subtitle}
            actions={actions}
            onOpenMobileMenu={() => setMobileOpen(true)}
            userName={profile.userName}
          />
        </Suspense>
        <main className="flex-1 min-w-0 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 animate-page-enter">
          <div className="mx-auto w-full max-w-7xl min-w-0">{children}</div>
        </main>
      </div>
    </div>
  );
}
