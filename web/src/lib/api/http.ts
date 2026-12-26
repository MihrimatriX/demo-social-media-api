import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import type { Api, ChatMessage, Comment, FeedPage, FriendRequest, Me, Post, RegisterRequest, UploadResult, UserSummary } from "../types";
import { ApiError } from "./errors";

// Gerçek API istemcisi. Kimlik HttpOnly cookie'lerde (token + refreshToken) taşınır; JS token görmez.
// 401 gelince /api/auth/refresh bir kez çağrılır ve istek tekrarlanır.
export class HttpApi implements Api {
  readonly isDemo = false;
  private refreshing: Promise<boolean> | null = null;
  private hub: HubConnection | null = null;
  private hubStarting: Promise<HubConnection> | null = null;
  private joinedRooms = new Set<string>();

  constructor(private readonly baseUrl: string) {}

  // ---- altyapı -------------------------------------------------------------

  private async request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const isForm = init.body instanceof FormData;
    const res = await fetch(this.baseUrl + path, {
      ...init,
      credentials: "include",
      headers: isForm || !init.body ? init.headers : { "Content-Type": "application/json", ...init.headers },
    });

    if (res.status === 401 && retry && !path.startsWith("/api/auth/")) {
      if (await this.refresh()) return this.request<T>(path, init, false);
    }
    if (!res.ok) throw await ApiError.fromResponse(res);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  /**
   * Single-flight refresh: aynı anda 401 alan istekler tek bir /refresh çağrısını bekler.
   * API refresh token'ı her kullanımda döndürür ve eski token tekrar gelirse bütün oturumları
   * kapatır; paralel iki refresh bu yüzden kullanıcıyı dışarı atardı.
   */
  private refresh(): Promise<boolean> {
    const call = () => fetch(this.baseUrl + "/api/auth/refresh", { method: "POST", credentials: "include" }).then((r) => r.ok);
    // Web Lock: aynı şey sekmeler arasında da geçerli. Sırası gelen sekme, öncekinin yazdığı yeni cookie'yi gönderir.
    // (navigator.locks sadece https ve localhost'ta vardır.)
    this.refreshing ??= Promise.resolve(navigator.locks ? navigator.locks.request("auth-refresh", call) : call())
      .catch(() => false)
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  private json(body: unknown): RequestInit {
    return { method: "POST", body: JSON.stringify(body) };
  }

  // ---- auth ----------------------------------------------------------------

  async me(): Promise<Me | null> {
    try {
      return await this.request<Me>("/api/auth/me");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        // Erişim token'ı süresi dolmuş olabilir; refresh token hâlâ geçerliyse oturumu sürdür.
        if (await this.refresh()) return this.request<Me>("/api/auth/me").catch(() => null);
        return null;
      }
      throw e;
    }
  }

  login(email: string, password: string) {
    return this.request<Me>("/api/auth/login", this.json({ email, password }));
  }

  async register(req: RegisterRequest) {
    await this.request("/api/auth/register", this.json(req));
  }

  async logout() {
    await this.hub?.stop().catch(() => {});
    this.hub = null;
    await this.request("/api/auth/logout", { method: "POST" });
  }

  async verifyEmail(token: string) {
    await this.request("/api/auth/verify-email", this.json({ token }));
  }

  // ---- gönderiler ----------------------------------------------------------

  feed(cursor?: string | null, limit = 10) {
    const q = new URLSearchParams({ limit: String(limit) });
    if (cursor) q.set("cursor", cursor);
    return this.request<FeedPage>(`/api/posts?${q}`);
  }

  savedPosts(cursor?: string | null, limit = 10) {
    const q = new URLSearchParams({ limit: String(limit) });
    if (cursor) q.set("cursor", cursor);
    return this.request<FeedPage>(`/api/posts/saved?${q}`);
  }

  async post(id: string) {
    try {
      return await this.request<Post>(`/api/posts/${id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  }

  createPost(content: string, imageObjectName?: string | null) {
    return this.request<Post>("/api/posts", this.json({ content, imageUrl: imageObjectName ?? null }));
  }

  async deletePost(id: string) {
    await this.request(`/api/posts/${id}`, { method: "DELETE" });
  }

  upload(file: File) {
    const form = new FormData();
    form.append("file", file);
    return this.request<UploadResult>("/api/files/upload", { method: "POST", body: form });
  }

  comment(postId: string, content: string) {
    return this.request<Comment>(`/api/posts/${postId}/comments`, this.json({ content }));
  }

  async toggleLike(postId: string) {
    return (await this.request<{ liked: boolean }>(`/api/posts/${postId}/like`, { method: "POST" })).liked;
  }

  async toggleSave(postId: string) {
    return (await this.request<{ saved: boolean }>(`/api/posts/${postId}/save`, { method: "POST" })).saved;
  }

  // ---- kullanıcılar / arkadaşlık -------------------------------------------

  searchUsers(query: string) {
    return this.request<UserSummary[]>(`/api/users/search?query=${encodeURIComponent(query)}`);
  }

  friends() {
    return this.request<UserSummary[]>("/api/friends");
  }

  friendRequests(incoming: boolean) {
    return this.request<FriendRequest[]>(`/api/friends/requests?incoming=${incoming}`);
  }

  async sendFriendRequest(userId: string) {
    await this.request("/api/friends/requests", this.json({ receiverId: userId }));
  }

  async acceptFriendRequest(requestId: string) {
    await this.request(`/api/friends/requests/${requestId}/accept`, { method: "PUT" });
  }

  async deleteFriendRequest(requestId: string) {
    await this.request(`/api/friends/requests/${requestId}`, { method: "DELETE" });
  }

  // ---- sohbet --------------------------------------------------------------

  openDirectRoom(userId: string) {
    return this.request<string>("/api/chat/rooms", this.json({ isGroupChat: false, memberIds: [userId] }));
  }

  messages(roomId: string) {
    return this.request<ChatMessage[]>(`/api/chat/rooms/${roomId}/messages`);
  }

  sendMessage(roomId: string, content: string) {
    return this.request<ChatMessage>(`/api/chat/rooms/${roomId}/messages`, this.json({ content }));
  }

  async subscribeRoom(roomId: string, onMessage: (m: ChatMessage) => void) {
    const hub = await this.connectHub();
    const handler = (m: ChatMessage) => {
      if (m.chatRoomId === roomId) onMessage(m);
    };
    hub.on("ReceiveMessage", handler);
    await hub.invoke("JoinRoom", roomId);
    this.joinedRooms.add(roomId);
    return () => {
      hub.off("ReceiveMessage", handler);
      this.joinedRooms.delete(roomId);
      if (hub.state === HubConnectionState.Connected) void hub.invoke("LeaveRoom", roomId).catch(() => {});
    };
  }

  private connectHub(): Promise<HubConnection> {
    if (this.hub?.state === HubConnectionState.Connected) return Promise.resolve(this.hub);
    this.hubStarting ??= (async () => {
      // WebSocket el sıkışmasındaki 401'i önlemek için önce cookie'deki erişim token'ı tazelenir.
      await this.refresh();
      const hub = new HubConnectionBuilder()
        .withUrl(this.baseUrl + "/chathub", { withCredentials: true })
        .withAutomaticReconnect()
        .configureLogging(LogLevel.Warning)
        .build();
      // Yeniden bağlanınca sunucudaki grup üyelikleri kaybolur; açık odalara tekrar katıl.
      hub.onreconnected(() => {
        for (const id of this.joinedRooms) void hub.invoke("JoinRoom", id).catch(() => {});
      });
      await hub.start();
      this.hub = hub;
      return hub;
    })().finally(() => {
      this.hubStarting = null;
    });
    return this.hubStarting;
  }
}
