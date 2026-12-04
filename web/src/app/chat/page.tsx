"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { RequireAuth, Spinner } from "@/components/RequireAuth";
import { errorMessage, getApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import type { ChatMessage, UserSummary } from "@/lib/types";

function Conversation({ friend }: { friend: UserSummary }) {
  const { user } = useAuth();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    setMessages(null);
    (async () => {
      const api = getApi();
      const id = await api.openDirectRoom(friend.id);
      if (cancelled) return;
      setRoomId(id);
      // Önce canlı yayına abone ol, sonra geçmişi çek: arada gelen mesaj kaçmasın (id ile tekilleştirilir).
      unsubscribe = await api.subscribeRoom(id, (m) => setMessages((prev) => (prev?.some((x) => x.id === m.id) ? prev : [...(prev ?? []), m])));
      const history = await api.messages(id);
      if (!cancelled)
        setMessages((prev) => {
          const live = (prev ?? []).filter((m) => !history.some((h) => h.id === m.id));
          return [...history, ...live];
        });
    })().catch((e) => setError(errorMessage(e)));
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [friend.id]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!roomId || !text.trim()) return;
    const content = text.trim();
    setText("");
    try {
      // REST ile gönderilir; hub mesajı odaya (bize de) yayınlar. Yanıtı da ekleyip id ile tekilleştiririz.
      const m = await getApi().sendMessage(roomId, content);
      setMessages((prev) => (prev?.some((x) => x.id === m.id) ? prev : [...(prev ?? []), m]));
    } catch (e) {
      setText(content);
      setError(errorMessage(e));
    }
  }

  return (
    <div className="card flex h-[70dvh] flex-col">
      <header className="flex items-center gap-3 border-b border-[var(--border)] p-3">
        <Avatar name={friend.nickname} src={friend.profilePictureUrl} size={32} />
        <span className="font-semibold">@{friend.nickname}</span>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {!messages && !error && <Spinner />}
        {messages?.length === 0 && <p className="text-center text-sm text-muted">İlk mesajı sen gönder 👋</p>}
        {messages?.map((m) => {
          const mine = m.senderId === user?.userId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-brand-600 text-white" : "bg-[var(--bg)]"}`}>
                <p className="whitespace-pre-wrap">{m.content}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? "text-white/70" : "text-muted"}`}>{timeAgo(m.sentAt)}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {error && <p className="px-4 text-sm text-rose-500">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-[var(--border)] p-3">
        <input className="input" placeholder="Mesaj yaz…" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
        <button className="btn" disabled={!roomId || !text.trim()}>
          Gönder
        </button>
      </form>
    </div>
  );
}

function Chat() {
  const withId = useSearchParams().get("with");
  const router = useRouter();
  const [friends, setFriends] = useState<UserSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getApi().friends().then(setFriends).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <p className="text-rose-500">{error}</p>;
  if (!friends) return <Spinner />;
  if (friends.length === 0)
    return (
      <p className="card p-4 text-sm">
        Sohbet için önce{" "}
        <Link href="/friends/" className="font-semibold text-brand-600 hover:underline">
          arkadaş ekle
        </Link>
        .
      </p>
    );

  const active = friends.find((f) => f.id === withId) ?? null;
  return (
    <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
      <ul className="card h-fit p-2">
        {friends.map((f) => (
          <li key={f.id}>
            <button
              onClick={() => router.replace(`/chat/?with=${f.id}`)}
              className={`flex w-full items-center gap-2 rounded-xl p-2 text-left text-sm hover:bg-[var(--bg)] ${f.id === active?.id ? "bg-[var(--bg)] font-semibold" : ""}`}
            >
              <Avatar name={f.nickname} src={f.profilePictureUrl} size={28} />@{f.nickname}
            </button>
          </li>
        ))}
      </ul>
      {active ? <Conversation friend={active} /> : <p className="card grid place-items-center p-8 text-sm text-muted">Soldan birini seç.</p>}
    </div>
  );
}

export default function ChatPage() {
  return (
    <RequireAuth>
      <Suspense fallback={<Spinner />}>
        <Chat />
      </Suspense>
    </RequireAuth>
  );
}
