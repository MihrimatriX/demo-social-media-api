"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { RequireAuth, Spinner } from "@/components/RequireAuth";
import { errorMessage, getApi } from "@/lib/api";
import type { FriendRequest, UserSummary } from "@/lib/types";

function Row({ user, children }: { user: UserSummary; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Avatar name={user.nickname} src={user.profilePictureUrl} size={36} />
      <span className="font-medium">@{user.nickname}</span>
      <div className="ml-auto flex gap-2">{children}</div>
    </li>
  );
}

function Friends() {
  const [friends, setFriends] = useState<UserSummary[] | null>(null);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const api = getApi();
    const [f, i, o] = await Promise.all([api.friends(), api.friendRequests(true), api.friendRequests(false)]);
    setFriends(f);
    setIncoming(i);
    setOutgoing(o);
  }, []);

  useEffect(() => {
    reload().catch((e) => setError(errorMessage(e)));
  }, [reload]);

  // Basit debounce: yazmayı bırakınca 300 ms sonra ara.
  useEffect(() => {
    if (!query.trim()) return setResults([]);
    const t = setTimeout(() => {
      getApi().searchUsers(query).then(setResults).catch((e) => setError(errorMessage(e)));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  async function act(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
      await reload();
      if (query.trim()) setResults(await getApi().searchUsers(query));
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  if (!friends) return <Spinner />;
  const pendingIds = new Set(outgoing.map((r) => r.user.id));

  return (
    <div className="space-y-4">
      {error && <p className="card p-3 text-sm text-rose-500">{error}</p>}

      <section className="card p-4">
        <h2 className="mb-2 font-semibold">Kişi ara</h2>
        <input className="input" placeholder="Kullanıcı adı veya tam e-posta" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className="divide-y divide-[var(--border)]">
          {results.map((u) => (
            <Row key={u.id} user={u}>
              {pendingIds.has(u.id) ? (
                <span className="text-sm text-muted">İstek gönderildi</span>
              ) : (
                <button className="btn !py-1 text-sm" onClick={() => act(() => getApi().sendFriendRequest(u.id))}>
                  Ekle
                </button>
              )}
            </Row>
          ))}
        </ul>
      </section>

      {incoming.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-1 font-semibold">Gelen istekler</h2>
          <ul className="divide-y divide-[var(--border)]">
            {incoming.map((r) => (
              <Row key={r.id} user={r.user}>
                <button className="btn !py-1 text-sm" onClick={() => act(() => getApi().acceptFriendRequest(r.id))}>
                  Kabul et
                </button>
                <button className="btn-ghost text-sm" onClick={() => act(() => getApi().deleteFriendRequest(r.id))}>
                  Reddet
                </button>
              </Row>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-4">
        <h2 className="mb-1 font-semibold">Arkadaşlar ({friends.length})</h2>
        {friends.length === 0 && <p className="text-sm text-muted">Henüz arkadaşın yok. Yukarıdan arayıp ekleyebilirsin.</p>}
        <ul className="divide-y divide-[var(--border)]">
          {friends.map((f) => (
            <Row key={f.id} user={f}>
              <Link href={`/chat/?with=${f.id}`} className="btn-ghost text-sm">
                💬 Mesaj
              </Link>
            </Row>
          ))}
        </ul>
      </section>

      {outgoing.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-1 font-semibold">Gönderdiğin istekler</h2>
          <ul className="divide-y divide-[var(--border)]">
            {outgoing.map((r) => (
              <Row key={r.id} user={r.user}>
                <button className="btn-ghost text-sm" onClick={() => act(() => getApi().deleteFriendRequest(r.id))}>
                  Geri çek
                </button>
              </Row>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function FriendsPage() {
  return (
    <RequireAuth>
      <Friends />
    </RequireAuth>
  );
}
