"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Composer } from "@/components/Composer";
import { PostCard } from "@/components/PostCard";
import { Spinner } from "@/components/RequireAuth";
import { errorMessage, getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Post } from "@/lib/types";

// Sonsuz kaydırma: listenin sonundaki görünmez eleman ekrana girince nextCursor ile sonraki sayfa çekilir.
export default function FeedPage() {
  const { user, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);

  const loadMore = useCallback(async (from: string | null, replace = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const page = await getApi().feed(from);
      setPosts((prev) => (replace ? page.items : [...prev, ...page.items.filter((p) => !prev.some((x) => x.id === p.id))]));
      setCursor(page.nextCursor);
      setDone(!page.nextCursor);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  // Oturum değişince (isLiked/isSaved kişiye özel) baştan yükle.
  useEffect(() => {
    if (!authLoading) void loadMore(null, true);
  }, [authLoading, user?.userId, loadMore]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && cursor) void loadMore(cursor);
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, done, loadMore]);

  return (
    <div className="space-y-4">
      {!authLoading && !user && (
        <div className="card p-4 text-sm">
          Akışı herkes görebilir. Paylaşmak, beğenmek ve sohbet için{" "}
          <Link href="/login/" className="font-semibold text-brand-600 hover:underline">
            giriş yap
          </Link>
          .
        </div>
      )}
      <Composer onCreated={(p) => setPosts((prev) => [p, ...prev])} />
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      <div ref={sentinel} />
      {loading && <Spinner />}
      {error && (
        <div className="card p-4 text-sm text-rose-500">
          {error}{" "}
          <button className="underline" onClick={() => loadMore(cursor, posts.length === 0)}>
            Tekrar dene
          </button>
        </div>
      )}
      {done && posts.length > 0 && <p className="py-6 text-center text-sm text-muted">Hepsi bu kadar 🎉</p>}
      {done && posts.length === 0 && !error && <p className="py-6 text-center text-sm text-muted">Henüz gönderi yok.</p>}
    </div>
  );
}
