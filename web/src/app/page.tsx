"use client";

import Link from "next/link";
import { Feed } from "@/components/Feed";
import { getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const load = (cursor: string | null) => getApi().feed(cursor);

export default function HomePage() {
  const { user, loading } = useAuth();
  return (
    <div className="space-y-4">
      {!loading && !user && (
        <div className="card p-4 text-sm">
          Akışı herkes görebilir. Paylaşmak, beğenmek ve sohbet için{" "}
          <Link href="/login/" className="font-semibold text-brand-600 hover:underline">
            giriş yap
          </Link>
          .
        </div>
      )}
      <Feed load={load} empty="Henüz gönderi yok." composer />
    </div>
  );
}
