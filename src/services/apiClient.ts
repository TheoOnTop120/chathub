export interface ApiUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: "user" | "admin";
  isActive: boolean;
  mustChangePassword: boolean;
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

export type ApiAdminUser = ApiUser;

export interface ApiAdminConversation {
  id: string;
  name: string;
  isGroup: boolean;
  memberCount: number;
  messageCount: number;
  lastMessage: string;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiAdminMessage extends ApiMessage {
  senderName: string;
}

export interface ApiSummary {
  users: number;
  activeUsers: number;
  conversations: number;
  messages: number;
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

  // Ajout du jeton CSRF pour les requêtes mutatives authentifiées.
  // Le jeton est lu depuis le cookie csrf_token (accessible via JavaScript)
  // et envoyé dans un header personnalisé pour éviter les requêtes forgées.
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const csrfToken = getCsrfTokenCookie();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const payload = (await response.json().catch(() => null)) as { error?: string } | T | null;

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && payload.error
        ? payload.error
        : "Le serveur n'a pas pu traiter la demande.";
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

function getCsrfTokenCookie(): string | null {
  if (typeof document === "undefined") return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; csrf_token=`);
  if (parts.length < 2) return null;
  return parts.pop()?.split(";").shift() ?? null;
}

export const apiClient = {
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
  updateProfile(values: { displayName?: string; username?: string }) {
    return request<{ user: ApiUser }>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(values),
    });
  },
  changePassword(currentPassword: string, newPassword: string) {
    return request<{ ok: boolean }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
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
  editMessage(messageId: string, text: string) {
    return request<{ message: ApiMessage }>(`/messages/${encodeURIComponent(messageId)}`, {
      method: "PATCH",
      body: JSON.stringify({ text }),
    });
  },
  deleteMessage(messageId: string) {
    return request<{ ok: boolean }>(`/messages/${encodeURIComponent(messageId)}`, {
      method: "DELETE",
    });
  },
  markConversationRead(conversationId: string) {
    return request<{ ok: boolean }>(`/conversations/${encodeURIComponent(conversationId)}/read`, {
      method: "POST",
    });
  },

  adminSummary() {
    return request<ApiSummary>("/admin/summary");
  },
  adminUsers(query = "") {
    return request<{ users: ApiAdminUser[] }>(`/admin/users?q=${encodeURIComponent(query)}`);
  },
  adminCreateUser(values: { email: string; username: string; displayName: string }) {
    return request<{ user: ApiAdminUser; temporaryPassword: string }>("/admin/users", {
      method: "POST",
      body: JSON.stringify(values),
    });
  },
  adminUpdateUser(id: string, values: { role?: "user" | "admin"; isActive?: boolean }) {
    return request<{ user: ApiAdminUser }>(`/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(values),
    });
  },
  adminDeleteUser(id: string) {
    return request<{ ok: boolean }>(`/admin/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
  adminResetPassword(id: string) {
    return request<{ temporaryPassword: string }>(
      `/admin/users/${encodeURIComponent(id)}/reset-password`,
      { method: "POST" },
    );
  },
  adminConversations() {
    return request<{ conversations: ApiAdminConversation[] }>("/admin/conversations");
  },
  adminMessages(conversationId: string) {
    return request<{ messages: ApiAdminMessage[] }>(
      `/admin/conversations/${encodeURIComponent(conversationId)}/messages`,
    );
  },
  adminDeleteConversation(id: string) {
    return request<{ ok: boolean }>(`/admin/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
  adminDeleteMessage(id: string) {
    return request<{ ok: boolean }>(`/admin/messages/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};
