"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !user) router.replace("/login/");
  }, [loading, user, router]);
  if (loading || !user) return <Spinner />;
  return <>{children}</>;
}

export function Spinner() {
  return (
    <div className="flex justify-center py-10" role="status" aria-label="Yükleniyor">
      <div className="size-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
    </div>
  );
}
