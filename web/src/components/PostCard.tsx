/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useState } from "react";
import { errorMessage, getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import type { Comment, Post } from "@/lib/types";
import { Avatar } from "./Avatar";

interface Props {
  post: Post;
  showAllComments?: boolean;
  onDeleted?(): void;
}

export function PostCard({ post: initial, showAllComments = false, onDeleted }: Props) {
  const { user } = useAuth();
  const [post, setPost] = useState(initial);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // İyimser güncelleme: UI hemen değişir, API hata verirse geri alınır.
  async function toggle(kind: "like" | "save") {
    if (!user) return setError("Bunun için giriş yapmalısın.");
    const before = post;
    const flag = kind === "like" ? "isLiked" : "isSaved";
    const count = kind === "like" ? "likeCount" : "saveCount";
    const next = !post[flag];
    setPost({ ...post, [flag]: next, [count]: post[count] + (next ? 1 : -1) });
    try {
      const api = getApi();
      const actual = kind === "like" ? await api.toggleLike(post.id) : await api.toggleSave(post.id);
      if (actual !== next) setPost({ ...before, [flag]: actual, [count]: before[count] + (actual === before[flag] ? 0 : actual ? 1 : -1) });
    } catch (e) {
      setPost(before);
      setError(errorMessage(e));
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const c: Comment = await getApi().comment(post.id, comment.trim());
      setPost((p) => ({
        ...p,
        commentCount: p.commentCount + 1,
        comments: showAllComments ? [...p.comments, c] : [c, ...p.comments].slice(0, 3),
      }));
      setComment("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Gönderi, yorumlarıyla birlikte silinsin mi?")) return;
    setBusy(true);
    setError(null);
    try {
      await getApi().deletePost(post.id);
      onDeleted?.();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const comments = showAllComments ? post.comments : [...post.comments].reverse();

  return (
    <article className="card overflow-hidden">
      <header className="flex items-center gap-3 px-4 pt-4">
        <Avatar name={post.authorNickname} src={post.authorProfilePictureUrl} />
        <div className="min-w-0">
          <div className="font-semibold">@{post.authorNickname}</div>
          <Link href={`/post/?id=${post.id}`} className="text-xs text-muted hover:underline">
            {timeAgo(post.createdAt)}
          </Link>
        </div>
        {user?.userId === post.userId && (
          <button className="btn-ghost ml-auto text-sm" onClick={remove} disabled={busy}>
            Sil
          </button>
        )}
      </header>

      <p className="whitespace-pre-wrap px-4 py-3 leading-relaxed">{post.content}</p>
      {post.imageUrl && <img src={post.imageUrl} alt="" className="max-h-[28rem] w-full bg-[var(--bg)] object-cover" loading="lazy" />}

      <div className="flex items-center gap-1 border-t border-[var(--border)] px-2 py-1.5 text-sm">
        <button className={`btn-ghost ${post.isLiked ? "!text-rose-500" : ""}`} onClick={() => toggle("like")} aria-pressed={post.isLiked}>
          {post.isLiked ? "♥" : "♡"} {post.likeCount}
        </button>
        <Link href={`/post/?id=${post.id}`} className="btn-ghost">
          💬 {post.commentCount}
        </Link>
        <button className={`btn-ghost ml-auto ${post.isSaved ? "!text-brand-600" : ""}`} onClick={() => toggle("save")} aria-pressed={post.isSaved}>
          {post.isSaved ? "★ Kaydedildi" : "☆ Kaydet"}
        </button>
      </div>

      {(comments.length > 0 || user) && (
        <div className="space-y-2 border-t border-[var(--border)] px-4 py-3 text-sm">
          {comments.map((c) => (
            <div key={c.id}>
              <span className="font-semibold">@{c.authorNickname}</span> <span className="whitespace-pre-wrap">{c.content}</span>{" "}
              <span className="text-xs text-muted">· {timeAgo(c.createdAt)}</span>
            </div>
          ))}
          {!showAllComments && post.commentCount > comments.length && (
            <Link href={`/post/?id=${post.id}`} className="block text-muted hover:underline">
              {post.commentCount} yorumun hepsini gör
            </Link>
          )}
          {user && (
            <form onSubmit={submitComment} className="flex gap-2 pt-1">
              <input className="input !py-1.5" placeholder="Yorum yaz…" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} />
              <button className="btn !py-1.5" disabled={busy || !comment.trim()}>
                Gönder
              </button>
            </form>
          )}
        </div>
      )}
      {error && <p className="px-4 pb-3 text-sm text-rose-500">{error}</p>}
    </article>
  );
}
