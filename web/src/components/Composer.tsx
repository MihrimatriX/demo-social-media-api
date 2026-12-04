/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";
import { errorMessage, getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Post, UploadResult } from "@/lib/types";
import { Avatar } from "./Avatar";

export function Composer({ onCreated }: { onCreated(p: Post): void }) {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [image, setImage] = useState<UploadResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!user) return null;

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      // Önce MinIO'ya yüklenir, dönen objectName gönderiye eklenir.
      setImage(await getApi().upload(file));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onCreated(await getApi().createPost(content.trim(), image?.objectName));
      setContent("");
      setImage(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div className="flex gap-3">
        <Avatar name={user.nickname} />
        <textarea
          className="input min-h-20 resize-y"
          placeholder={`Ne düşünüyorsun, @${user.nickname}?`}
          value={content}
          maxLength={1000}
          onChange={(e) => setContent(e.target.value)}
        />
      </div>
      {image && (
        <div className="relative">
          <img src={image.url} alt="" className="max-h-64 w-full rounded-xl object-cover" />
          <button type="button" onClick={() => setImage(null)} className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-sm text-white">
            Kaldır
          </button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" className="btn-ghost text-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
          🖼️ Görsel
        </button>
        <span className="text-xs text-muted">{content.length}/1000</span>
        <button className="btn ml-auto" disabled={busy || !content.trim()}>
          Paylaş
        </button>
      </div>
      {error && <p className="text-sm text-rose-500">{error}</p>}
    </form>
  );
}
