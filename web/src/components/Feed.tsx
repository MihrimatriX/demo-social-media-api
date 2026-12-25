"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { FeedPage, Post } from "@/lib/types";
import { Composer } from "./Composer";
import { PostCard } from "./PostCard";
import { Spinner } from "./RequireAuth";

interface Props {
  /** Bir sayfa getirir. Render'lar arasında aynı fonksiyon olmalı (modül düzeyinde tanımlayın). */
  load(cursor: string | null): Promise<FeedPage>;
  empty: string;
  composer?: boolean;
}

// Sonsuz kaydırma: listenin sonundaki görünmez eleman ekrana girince nextCursor ile sonraki sayfa çekilir.
export function Feed({ load, empty, composer = false }: Props) {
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
      const page = await load(from);
      setPosts((prev) => (replace ? page.items : [...prev, ...page.items.filter((p) => !prev.some((x) => x.id === p.id))]));
      setCursor(page.nextCursor);
      setDone(!page.nextCursor);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [load]);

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
      {composer && <Composer onCreated={(p) => setPosts((prev) => [p, ...prev])} />}
      {posts.map((p) => (
        <PostCard key={p.id} post={p} onDeleted={() => setPosts((prev) => prev.filter((x) => x.id !== p.id))} />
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
      {done && posts.length === 0 && !error && <p className="py-6 text-center text-sm text-muted">{empty}</p>}
    </div>
  );
}
