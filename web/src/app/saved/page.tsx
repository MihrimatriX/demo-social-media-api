"use client";

import { Feed } from "@/components/Feed";
import { RequireAuth } from "@/components/RequireAuth";
import { getApi } from "@/lib/api";

const load = (cursor: string | null) => getApi().savedPosts(cursor);

export default function SavedPage() {
  return (
    <RequireAuth>
      <h1 className="mb-4 text-xl font-bold">Kaydedilenler</h1>
      <Feed load={load} empty="Henüz kaydettiğin gönderi yok." />
    </RequireAuth>
  );
}
