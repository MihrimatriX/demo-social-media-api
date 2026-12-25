// API sözleşmesi (DemoSocialMedia.Application DTO'ları ile birebir).

export interface Me {
  userId: string;
  email: string;
  nickname: string;
}

export interface UserSummary {
  id: string;
  nickname: string;
  profilePictureUrl: string | null;
}

export interface Comment {
  id: string;
  userId: string;
  authorNickname: string;
  content: string;
  createdAt: string;
}

export interface Post {
  id: string;
  userId: string;
  authorNickname: string;
  authorProfilePictureUrl: string | null;
  content: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  saveCount: number;
  commentCount: number;
  comments: Comment[];
  isLiked: boolean;
  isSaved: boolean;
}

export interface FeedPage {
  items: Post[];
  nextCursor: string | null;
}

export interface FriendRequest {
  id: string;
  user: UserSummary;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  chatRoomId: string;
  senderId: string;
  content: string;
  sentAt: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  nickname: string;
  email: string;
  password: string;
  dateOfBirth: string; // yyyy-MM-dd
  isAgreedKvkk: boolean;
  isAgreedConsent: boolean;
  newsletterOptIn: boolean;
}

export interface UploadResult {
  url: string;
  objectName: string;
}

// Hem gerçek HTTP istemcisi hem demo (mock) istemcisi bu arayüzü uygular.
export interface Api {
  readonly isDemo: boolean;
  me(): Promise<Me | null>;
  login(email: string, password: string): Promise<Me>;
  register(req: RegisterRequest): Promise<void>;
  logout(): Promise<void>;
  verifyEmail(token: string): Promise<void>;

  feed(cursor?: string | null, limit?: number): Promise<FeedPage>;
  savedPosts(cursor?: string | null, limit?: number): Promise<FeedPage>;
  post(id: string): Promise<Post | null>;
  createPost(content: string, imageObjectName?: string | null): Promise<Post>;
  deletePost(id: string): Promise<void>;
  upload(file: File): Promise<UploadResult>;
  comment(postId: string, content: string): Promise<Comment>;
  toggleLike(postId: string): Promise<boolean>;
  toggleSave(postId: string): Promise<boolean>;

  searchUsers(query: string): Promise<UserSummary[]>;
  friends(): Promise<UserSummary[]>;
  friendRequests(incoming: boolean): Promise<FriendRequest[]>;
  sendFriendRequest(userId: string): Promise<void>;
  acceptFriendRequest(requestId: string): Promise<void>;
  /** Gelen isteği reddeder ya da gönderilen isteği geri çeker. */
  deleteFriendRequest(requestId: string): Promise<void>;

  /** Birebir oda; API aynı iki kişi için hep aynı odayı döner. */
  openDirectRoom(userId: string): Promise<string>;
  messages(roomId: string): Promise<ChatMessage[]>;
  sendMessage(roomId: string, content: string): Promise<ChatMessage>;
  /** Odaya canlı abone olur; dönen fonksiyon aboneliği bırakır. */
  subscribeRoom(roomId: string, onMessage: (m: ChatMessage) => void): Promise<() => void>;
}
