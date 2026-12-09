export interface ApiUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  createdAt: string;
}

export interface ApiMember {
  id: string;
  username: string;
  displayName: string;
}

export interface ApiConversation {
  id: string;
  name: string;
  isGroup: boolean;
  members: ApiMember[];
  lastMessage: string;
  lastMessageAt: string | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  replyTo: string | null;
  sentAt: string;
  editedAt: string | null;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const payload = (await response.json().catch(() => null)) as
    | { error?: string }
    | T
    | null;

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && payload.error
        ? payload.error
        : "Le serveur n'a pas pu traiter la demande.";
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export const apiClient = {
  register(values: { email: string; username: string; displayName: string; password: string }) {
    return request<{ user: ApiUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(values),
    });
  },
  login(values: { email: string; password: string }) {
    return request<{ user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(values),
    });
  },
  logout() {
    return request<{ ok: boolean }>("/auth/logout", { method: "POST" });
  },
  currentUser() {
    return request<{ user: ApiUser }>("/auth/me");
  },
  searchUsers(query: string) {
    return request<{ users: ApiMember[] }>(`/users?q=${encodeURIComponent(query)}`);
  },
  conversations() {
    return request<{ conversations: ApiConversation[] }>("/conversations");
  },
  createDirectConversation(userId: string) {
    return request<{ conversation: ApiConversation }>("/conversations/direct", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },
  messages(conversationId: string) {
    return request<{ messages: ApiMessage[] }>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
    );
  },
  sendMessage(conversationId: string, text: string) {
    return request<{ message: ApiMessage }>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: "POST", body: JSON.stringify({ text }) },
    );
  },
  markConversationRead(conversationId: string) {
    return request<{ ok: boolean }>(
      `/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: "POST" },
    );
  },
};
