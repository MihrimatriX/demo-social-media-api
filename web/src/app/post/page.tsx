"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { Spinner } from "@/components/RequireAuth";
import { errorMessage, getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Post } from "@/lib/types";

// Statik export'ta dinamik segment ([id]) build anında bilinmediği için id query string'den okunur.
function PostDetail() {
  const id = useSearchParams().get("id");
  const { loading: authLoading, user } = useAuth();
  const router = useRouter();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || authLoading) return;
    getApi().post(id).then(setPost).catch((e) => setError(errorMessage(e)));
  }, [id, authLoading, user?.userId]);

  if (error) return <p className="text-rose-500">{error}</p>;
  if (!id || post === null) return <p className="text-muted">Gönderi bulunamadı.</p>;
  if (post === undefined) return <Spinner />;
  return <PostCard key={post.id} post={post} showAllComments onDeleted={() => router.push("/")} />;
}

export default function PostPage() {
  return (
    <div className="space-y-4">
      <Link href="/" className="btn-ghost text-sm">
        ← Akışa dön
      </Link>
      <Suspense fallback={<Spinner />}>
        <PostDetail />
      </Suspense>
    </div>
  );
}
