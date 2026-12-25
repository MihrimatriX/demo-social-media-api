import type { Api, ChatMessage, Comment, FeedPage, FriendRequest, Me, Post, RegisterRequest, UploadResult, UserSummary } from "../types";
import { ApiError } from "./errors";

// Demo modu: API olmadan, tarayıcıda (localStorage) çalışan sahte backend.
// GitHub Pages'teki örnek bu modda çalışır. Kurallar API'dekilerle aynı tutuldu
// (keyset sayfalama, like/save aç-kapa, arkadaşlık kuralları, birebir odanın tekilliği).

interface DbUser extends UserSummary {
  email: string;
  password: string;
}
interface DbPost {
  id: string;
  userId: string;
  content: string;
  imageUrl: string | null;
  createdAt: string;
  likes: string[];
  saves: string[];
}
interface DbComment extends Omit<Comment, "authorNickname"> {
  postId: string;
}
interface DbFriendRequest {
  id: string;
  senderId: string;
  receiverId: string;
  createdAt: string;
  status: "Pending" | "Accepted";
}
interface DbRoom {
  id: string;
  members: string[];
}
interface Db {
  version: number;
  users: DbUser[];
  posts: DbPost[];
  comments: DbComment[];
  requests: DbFriendRequest[];
  friendships: [string, string][];
  rooms: DbRoom[];
  messages: ChatMessage[];
  session: string | null;
}

const KEY = "demo-social-db";
const VERSION = 1;
const DEMO_PASSWORD = "Demo123!";
export const DEMO_CREDENTIALS = { email: "demo@demo.dev", password: DEMO_PASSWORD };

const uuid = () => crypto.randomUUID();
// Ordinal karşılaştırma (localeCompare '-' gibi karakterleri farklı sıralar; imleçle tutarlı olmalı).
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
// Demo dışarıdan görsel çekmez (üçüncü taraf isteği yok, çevrimdışı da çalışır): görseller satır içi SVG.
const svg = (body: string, w: number, h: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`;
const scene = (from: string, to: string, emoji: string) =>
  svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
      `<rect width="800" height="500" fill="url(#g)"/><text x="400" y="290" font-size="160" text-anchor="middle">${emoji}</text>`,
    800,
    500,
  );
const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function seed(): Db {
  const people = ["demo", "ayse", "mehmet", "zeynep", "can", "elif", "burak"].map((n) => ({
    id: uuid(),
    nickname: n,
    email: `${n}@demo.dev`,
    password: DEMO_PASSWORD,
    profilePictureUrl: null as string | null,
  }));
  const [me, ayse, mehmet, zeynep, can, elif, burak] = people;

  const texts: [DbUser, string, string | null][] = [
    [ayse, "Bu sabah Moda sahilinde koşu 🏃‍♀️ Hava harikaydı.", scene("#5ec4f0", "#2b6fd6", "🌊")],
    [mehmet, ".NET 10'da yeni gelen field keyword'ü kullanan var mı? Property'lerde backing field yazmaktan kurtulduk.", null],
    [zeynep, "Hafta sonu Kapadokya. Balonlar için 05:00'te kalktık ama değdi 🎈", scene("#f7b267", "#f25c54", "🎈")],
    [can, "Keyset pagination vs offset: offset'te yeni kayıt gelince sayfalar kayıyor. Bu demoda feed cursor ile çalışıyor.", null],
    [elif, "Yeni kahve dükkanı keşfi ☕ Filtre kahveleri çok iyi.", scene("#c8a27c", "#6b4226", "☕")],
    [burak, "Unreal'e geçiş yapan Unity'ciler: Actor ↔ GameObject, Component ↔ MonoBehaviour diye düşünün, gerisi oturuyor.", null],
    [ayse, "Kitap önerisi: 'Designing Data-Intensive Applications'. Her backend geliştiricisi okumalı.", null],
    [mehmet, "SignalR ile canlı sohbet: mesajlar REST ile gidiyor, hub sadece yayın yapıyor. Gönderen taklit edilemiyor.", null],
    [zeynep, "Galata'dan gün batımı 🌇", scene("#ff9a8b", "#6a3093", "🌇")],
    [can, "Refresh token rotation + reuse detection: çalınan token bir kez kullanılınca bütün oturumlar kapanıyor.", null],
    [elif, "Pazar kahvaltısı 🍳", scene("#fff1a8", "#f6a740", "🍳")],
    [burak, "Docker compose up ve her şey ayakta: Postgres, MinIO, API, web.", null],
    [me, "Merhaba! Bu demo hesabı. Gönderi paylaşmayı, beğenmeyi ve sohbeti deneyebilirsin 👋", null],
  ];
  const posts: DbPost[] = texts.map(([u, content, imageUrl], i) => ({
    id: uuid(),
    userId: u.id,
    content,
    imageUrl,
    createdAt: minutesAgo(30 + i * 95),
    likes: people.filter((_, j) => (i + j) % 3 === 0).map((p) => p.id),
    saves: [],
  }));
  const comments: DbComment[] = [
    { id: uuid(), postId: posts[0].id, userId: mehmet.id, content: "Ben de yarın geliyorum!", createdAt: minutesAgo(20) },
    { id: uuid(), postId: posts[1].id, userId: can.id, content: "Evet, çok daha temiz oldu.", createdAt: minutesAgo(100) },
    { id: uuid(), postId: posts[2].id, userId: elif.id, content: "Muhteşem görünüyor 😍", createdAt: minutesAgo(180) },
  ];
  const dm: DbRoom = { id: uuid(), members: [me.id, ayse.id] };
  return {
    version: VERSION,
    users: people,
    posts,
    comments,
    requests: [
      { id: uuid(), senderId: zeynep.id, receiverId: me.id, createdAt: minutesAgo(60), status: "Pending" },
      { id: uuid(), senderId: me.id, receiverId: burak.id, createdAt: minutesAgo(90), status: "Pending" },
    ],
    friendships: [
      [me.id, ayse.id],
      [me.id, mehmet.id],
    ],
    rooms: [dm],
    messages: [
      { id: uuid(), chatRoomId: dm.id, senderId: ayse.id, content: "Selam! Demo nasıl gidiyor?", sentAt: minutesAgo(15) },
      { id: uuid(), chatRoomId: dm.id, senderId: me.id, content: "Gayet iyi, sohbet de canlı çalışıyor 🙂", sentAt: minutesAgo(14) },
    ],
    session: null,
  };
}

const REPLIES = ["Haha, aynen 😄", "Kesinlikle katılıyorum.", "Sonra konuşalım mı?", "Bu demo gayet iyi olmuş 👍", "Az önce gördüm, süper!"];

export class MockApi implements Api {
  readonly isDemo = true;
  private db: Db;
  private listeners = new Map<string, Set<(m: ChatMessage) => void>>();

  constructor() {
    this.db = this.load();
  }

  /** Demo verisini sıfırlar (UI'daki "Demo verisini sıfırla" düğmesi). */
  reset() {
    this.db = seed();
    this.save();
  }

  private load(): Db {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Db;
        if (parsed.version === VERSION) return parsed;
      }
    } catch {
      /* gizli pencere vb.: bellekte çalış */
    }
    return seed();
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
    } catch {
      /* depolama yoksa sadece bellekte tut */
    }
  }

  private requireUser(): DbUser {
    const u = this.db.users.find((x) => x.id === this.db.session);
    if (!u) throw new ApiError(401, "Oturum açmanız gerekiyor.");
    return u;
  }

  private nick(userId: string) {
    return this.db.users.find((u) => u.id === userId)?.nickname ?? "?";
  }

  private summary(u: DbUser): UserSummary {
    return { id: u.id, nickname: u.nickname, profilePictureUrl: u.profilePictureUrl };
  }

  private areFriends(a: string, b: string) {
    return this.db.friendships.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  }

  private toPost(p: DbPost, full = false): Post {
    const uid = this.db.session;
    const author = this.db.users.find((u) => u.id === p.userId);
    const all = this.db.comments.filter((c) => c.postId === p.id);
    const shown = full
      ? [...all].sort((a, b) => cmp(a.createdAt, b.createdAt))
      : [...all].sort((a, b) => cmp(b.createdAt, a.createdAt)).slice(0, 3);
    return {
      id: p.id,
      userId: p.userId,
      authorNickname: author?.nickname ?? "?",
      authorProfilePictureUrl: author?.profilePictureUrl ?? null,
      content: p.content,
      imageUrl: p.imageUrl,
      createdAt: p.createdAt,
      likeCount: p.likes.length,
      saveCount: p.saves.length,
      commentCount: all.length,
      comments: shown.map(({ postId: _postId, ...c }) => ({ ...c, authorNickname: this.nick(c.userId) })),
      isLiked: !!uid && p.likes.includes(uid),
      isSaved: !!uid && p.saves.includes(uid),
    };
  }

  // ---- auth ----------------------------------------------------------------

  async me(): Promise<Me | null> {
    await delay(50);
    const u = this.db.users.find((x) => x.id === this.db.session);
    return u ? { userId: u.id, email: u.email, nickname: u.nickname } : null;
  }

  async login(email: string, password: string): Promise<Me> {
    await delay();
    const u = this.db.users.find((x) => x.email === email.trim().toLowerCase());
    if (!u || u.password !== password) throw new ApiError(401, "E-posta veya şifre hatalı.");
    this.db.session = u.id;
    this.save();
    return { userId: u.id, email: u.email, nickname: u.nickname };
  }

  async register(req: RegisterRequest): Promise<void> {
    await delay();
    const email = req.email.trim().toLowerCase();
    if (this.db.users.some((u) => u.email === email)) throw new ApiError(409, "Bu e-posta ile kayıtlı bir kullanıcı zaten var.");
    this.db.users.push({ id: uuid(), email, password: req.password, nickname: req.nickname, profilePictureUrl: null });
    this.save();
  }

  async logout() {
    this.db.session = null;
    this.save();
  }

  async verifyEmail() {
    // Demo'da e-posta gönderilmez, doğrulanacak bir şey yok.
    await delay();
  }

  // ---- gönderiler ----------------------------------------------------------

  async feed(cursor?: string | null, limit = 10): Promise<FeedPage> {
    await delay(250);
    return this.page(this.db.posts, cursor, limit);
  }

  async savedPosts(cursor?: string | null, limit = 10): Promise<FeedPage> {
    await delay(250);
    const me = this.requireUser();
    return this.page(this.db.posts.filter((p) => p.saves.includes(me.id)), cursor, limit);
  }

  private page(posts: DbPost[], cursor: string | null | undefined, limit: number): FeedPage {
    const sorted = [...posts].sort((a, b) => cmp(b.createdAt, a.createdAt) || cmp(b.id, a.id));
    let start = 0;
    if (cursor) {
      const [at, id] = atob(cursor).split("|");
      start = sorted.findIndex((p) => p.createdAt < at || (p.createdAt === at && p.id < id));
      if (start < 0) start = sorted.length;
    }
    const page = sorted.slice(start, start + limit);
    const last = page[page.length - 1];
    const hasMore = start + limit < sorted.length;
    return { items: page.map((p) => this.toPost(p)), nextCursor: hasMore && last ? btoa(`${last.createdAt}|${last.id}`) : null };
  }

  async post(id: string) {
    await delay();
    const p = this.db.posts.find((x) => x.id === id);
    return p ? this.toPost(p, true) : null;
  }

  async createPost(content: string, imageObjectName?: string | null) {
    await delay();
    const u = this.requireUser();
    if (!content.trim()) throw new ApiError(400, "Gönderi boş olamaz.");
    const p: DbPost = { id: uuid(), userId: u.id, content, imageUrl: imageObjectName ?? null, createdAt: new Date().toISOString(), likes: [], saves: [] };
    this.db.posts.push(p);
    this.save();
    return this.toPost(p);
  }

  async deletePost(id: string) {
    await delay();
    const u = this.requireUser();
    const p = this.db.posts.find((x) => x.id === id);
    if (!p) throw new ApiError(404, "Gönderi bulunamadı.");
    if (p.userId !== u.id) throw new ApiError(403, "Sadece kendi gönderinizi silebilirsiniz.");
    this.db.posts = this.db.posts.filter((x) => x.id !== id);
    this.db.comments = this.db.comments.filter((c) => c.postId !== id);
    this.save();
  }

  async upload(file: File): Promise<UploadResult> {
    this.requireUser();
    if (file.size > 5 * 1024 * 1024) throw new ApiError(400, "Dosya 5 MB'ı aşamaz.");
    if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.type))
      throw new ApiError(400, "Sadece JPEG, PNG, GIF veya WebP yüklenebilir.");
    // Demo'da dosya yüklenmez; küçültülmüş bir data URL olarak saklanır.
    const url = await shrinkImage(file);
    return { url, objectName: url };
  }

  async comment(postId: string, content: string): Promise<Comment> {
    await delay();
    const u = this.requireUser();
    if (!this.db.posts.some((p) => p.id === postId)) throw new ApiError(404, "Gönderi bulunamadı.");
    const c: DbComment = { id: uuid(), postId, userId: u.id, content, createdAt: new Date().toISOString() };
    this.db.comments.push(c);
    this.save();
    return { id: c.id, userId: c.userId, content: c.content, createdAt: c.createdAt, authorNickname: u.nickname };
  }

  private toggle(postId: string, key: "likes" | "saves") {
    const u = this.requireUser();
    const p = this.db.posts.find((x) => x.id === postId);
    if (!p) throw new ApiError(404, "Gönderi bulunamadı.");
    const on = !p[key].includes(u.id);
    p[key] = on ? [...p[key], u.id] : p[key].filter((x) => x !== u.id);
    this.save();
    return on;
  }

  async toggleLike(postId: string) {
    return this.toggle(postId, "likes");
  }

  async toggleSave(postId: string) {
    return this.toggle(postId, "saves");
  }

  // ---- kullanıcılar / arkadaşlık -------------------------------------------

  async searchUsers(query: string) {
    await delay();
    const me = this.requireUser();
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return this.db.users
      .filter((u) => u.id !== me.id && !this.areFriends(me.id, u.id))
      .filter((u) => u.nickname.toLowerCase().includes(q) || u.email === q)
      .map((u) => this.summary(u));
  }

  async friends() {
    await delay();
    const me = this.requireUser();
    return this.db.users.filter((u) => this.areFriends(me.id, u.id)).map((u) => this.summary(u));
  }

  async friendRequests(incoming: boolean): Promise<FriendRequest[]> {
    await delay();
    const me = this.requireUser();
    return this.db.requests
      .filter((r) => r.status === "Pending" && (incoming ? r.receiverId === me.id : r.senderId === me.id))
      .map((r) => {
        const other = this.db.users.find((u) => u.id === (incoming ? r.senderId : r.receiverId))!;
        return { id: r.id, user: this.summary(other), createdAt: r.createdAt };
      });
  }

  async sendFriendRequest(userId: string) {
    await delay();
    const me = this.requireUser();
    if (userId === me.id) throw new ApiError(400, "Kendinize arkadaşlık isteği gönderemezsiniz.");
    if (this.areFriends(me.id, userId)) throw new ApiError(409, "Zaten arkadaşsınız.");
    const pending = this.db.requests.some(
      (r) => r.status === "Pending" && ((r.senderId === me.id && r.receiverId === userId) || (r.senderId === userId && r.receiverId === me.id)),
    );
    if (pending) throw new ApiError(409, "Bekleyen bir istek zaten var.");
    this.db.requests.push({ id: uuid(), senderId: me.id, receiverId: userId, createdAt: new Date().toISOString(), status: "Pending" });
    this.save();
  }

  async acceptFriendRequest(requestId: string) {
    await delay();
    const me = this.requireUser();
    const r = this.db.requests.find((x) => x.id === requestId && x.receiverId === me.id && x.status === "Pending");
    if (!r) throw new ApiError(404, "İstek bulunamadı.");
    r.status = "Accepted";
    this.db.friendships.push([r.senderId, r.receiverId]);
    this.save();
  }

  async deleteFriendRequest(requestId: string) {
    await delay();
    const me = this.requireUser();
    const r = this.db.requests.find((x) => x.id === requestId && x.status === "Pending" && (x.receiverId === me.id || x.senderId === me.id));
    if (!r) throw new ApiError(404, "Bekleyen istek bulunamadı.");
    this.db.requests = this.db.requests.filter((x) => x !== r);
    this.save();
  }

  // ---- sohbet --------------------------------------------------------------

  async openDirectRoom(userId: string) {
    const me = this.requireUser();
    let room = this.db.rooms.find((r) => r.members.length === 2 && r.members.includes(me.id) && r.members.includes(userId));
    if (!room) {
      room = { id: uuid(), members: [me.id, userId] };
      this.db.rooms.push(room);
      this.save();
    }
    return room.id;
  }

  private requireMember(roomId: string) {
    const me = this.requireUser();
    const room = this.db.rooms.find((r) => r.id === roomId);
    if (!room?.members.includes(me.id)) throw new ApiError(403, "Bu odanın üyesi değilsiniz.");
    return { me, room };
  }

  async messages(roomId: string) {
    await delay();
    this.requireMember(roomId);
    return this.db.messages.filter((m) => m.chatRoomId === roomId).sort((a, b) => cmp(a.sentAt, b.sentAt));
  }

  async sendMessage(roomId: string, content: string) {
    const { me, room } = this.requireMember(roomId);
    const m = this.push(roomId, me.id, content);
    // Karşı taraf "canlı" cevap verir: gerçek uygulamadaki SignalR yayınını taklit eder.
    const other = room.members.find((id) => id !== me.id);
    if (other) setTimeout(() => this.push(roomId, other, REPLIES[Math.floor(Math.random() * REPLIES.length)]), 1200);
    return m;
  }

  private push(roomId: string, senderId: string, content: string) {
    const m: ChatMessage = { id: uuid(), chatRoomId: roomId, senderId, content, sentAt: new Date().toISOString() };
    this.db.messages.push(m);
    this.save();
    this.listeners.get(roomId)?.forEach((fn) => fn(m));
    return m;
  }

  async subscribeRoom(roomId: string, onMessage: (m: ChatMessage) => void) {
    this.requireMember(roomId);
    const set = this.listeners.get(roomId) ?? new Set();
    set.add(onMessage);
    this.listeners.set(roomId, set);
    return () => void set.delete(onMessage);
  }
}

function shrinkImage(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => reject(new ApiError(400, "Görsel okunamadı."));
    img.src = URL.createObjectURL(file);
  });
}
