import type { Conversation } from "../types/conversation";
import type { Message } from "../types/message";
import type { UserProfile } from "../types/profile";
import type { AppPreferences } from "../types/preferences";
import type { AppNotification } from "../types/notification";
import { defaultProfile } from "../data/profile";
import { defaultPreferences } from "../data/preferences";
import { demoNotifications } from "../data/notifications";

export const STORAGE_KEY = "chathub-state";
export const STORAGE_VERSION = 1;

export interface StoredState {
  version: number;
  conversations: Conversation[];
  messages: Record<string, Message[]>;
  profile: UserProfile;
  preferences: AppPreferences;
  notifications: AppNotification[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateConversation(raw: unknown): Conversation | null {
  if (!isObject(raw)) return null;
  const id = raw.id;
  if (typeof id !== "string" || !id) return null;
  const name = typeof raw.name === "string" ? raw.name : "Conversation";
  const avatarColor = typeof raw.avatarColor === "string" ? raw.avatarColor : "#38e0c9";
  const initials = typeof raw.initials === "string" ? raw.initials : name.slice(0, 2).toUpperCase();
  const lastMessage = typeof raw.lastMessage === "string" ? raw.lastMessage : "";
  const lastMessageAt = typeof raw.lastMessageAt === "string" ? raw.lastMessageAt : "";
  const unreadCount =
    typeof raw.unreadCount === "number" && raw.unreadCount >= 0 ? raw.unreadCount : 0;
  const online = typeof raw.online === "boolean" ? raw.online : undefined;
  const pinned = typeof raw.pinned === "boolean" ? raw.pinned : false;
  const archived = typeof raw.archived === "boolean" ? raw.archived : false;
  return {
    id,
    name,
    avatarColor,
    initials,
    lastMessage,
    lastMessageAt,
    unreadCount,
    online,
    pinned,
    archived,
  };
}

function validateMessage(raw: unknown): Message | null {
  if (!isObject(raw)) return null;
  const id = raw.id;
  const conversationId = raw.conversationId;
  if (typeof id !== "string" || !id) return null;
  if (typeof conversationId !== "string" || !conversationId) return null;
  const text = typeof raw.text === "string" ? raw.text : "";
  const sentAt = typeof raw.sentAt === "string" ? raw.sentAt : new Date().toISOString();
  const direction = raw.direction === "in" || raw.direction === "out" ? raw.direction : "in";
  const replyTo = typeof raw.replyTo === "string" ? raw.replyTo : undefined;
  const reactions = Array.isArray(raw.reactions)
    ? raw.reactions.filter((r): r is string => typeof r === "string")
    : undefined;
  return { id, conversationId, text, sentAt, direction, replyTo, reactions };
}

function validateProfile(raw: unknown): UserProfile {
  if (!isObject(raw)) return { ...defaultProfile };
  return {
    displayName: typeof raw.displayName === "string" ? raw.displayName : defaultProfile.displayName,
    username: typeof raw.username === "string" ? raw.username : defaultProfile.username,
    bio: typeof raw.bio === "string" ? raw.bio : defaultProfile.bio,
    status:
      raw.status === "online" ||
      raw.status === "away" ||
      raw.status === "busy" ||
      raw.status === "offline"
        ? raw.status
        : defaultProfile.status,
    avatarDataUrl: typeof raw.avatarDataUrl === "string" ? raw.avatarDataUrl : null,
  };
}

function validatePreferences(raw: unknown): AppPreferences {
  if (!isObject(raw)) return { ...defaultPreferences };
  const n = isObject(raw.notifications) ? raw.notifications : {};
  const u = isObject(raw.ui) ? raw.ui : {};
  return {
    notifications: {
      messages:
        typeof n.messages === "boolean" ? n.messages : defaultPreferences.notifications.messages,
      groups: typeof n.groups === "boolean" ? n.groups : defaultPreferences.notifications.groups,
      sounds: typeof n.sounds === "boolean" ? n.sounds : defaultPreferences.notifications.sounds,
      previews:
        typeof n.previews === "boolean" ? n.previews : defaultPreferences.notifications.previews,
    },
    ui: {
      compact: typeof u.compact === "boolean" ? u.compact : defaultPreferences.ui.compact,
      animations:
        typeof u.animations === "boolean" ? u.animations : defaultPreferences.ui.animations,
      showPreviews:
        typeof u.showPreviews === "boolean" ? u.showPreviews : defaultPreferences.ui.showPreviews,
    },
  };
}

function validateNotification(raw: unknown): AppNotification | null {
  if (!isObject(raw)) return null;
  const id = raw.id;
  const title = raw.title;
  const body = raw.body;
  if (typeof id !== "string" || !id) return null;
  if (
    raw.type !== "message" &&
    raw.type !== "mention" &&
    raw.type !== "invite" &&
    raw.type !== "system"
  ) {
    return null;
  }
  return {
    id,
    type: raw.type,
    title: typeof title === "string" ? title : "Notification",
    body: typeof body === "string" ? body : "",
    read: typeof raw.read === "boolean" ? raw.read : false,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    conversationId: typeof raw.conversationId === "string" ? raw.conversationId : undefined,
  };
}

function migrate(raw: unknown): StoredState | null {
  if (!isObject(raw)) return null;
  // Version 0 (no version field) -> treat as v1 if shape matches.
  const version = typeof raw.version === "number" ? raw.version : 0;
  if (version > STORAGE_VERSION) return null; // future format, ignore
  // For now, only v0/v1 supported.
  const conversationsRaw = Array.isArray(raw.conversations) ? raw.conversations : [];
  const conversations = conversationsRaw
    .map(validateConversation)
    .filter((c): c is Conversation => c !== null);
  const messagesRaw = isObject(raw.messages) ? raw.messages : {};
  const messages: Record<string, Message[]> = {};
  for (const [key, value] of Object.entries(messagesRaw)) {
    if (!Array.isArray(value)) continue;
    const validated = value.map(validateMessage).filter((m): m is Message => m !== null);
    messages[key] = validated;
  }
  const notifications = Array.isArray(raw.notifications)
    ? raw.notifications
        .map(validateNotification)
        .filter((n): n is AppNotification => n !== null)
    : [...demoNotifications];
  return {
    version: STORAGE_VERSION,
    conversations,
    messages,
    profile: validateProfile(raw.profile),
    preferences: validatePreferences(raw.preferences),
    notifications,
  };
}

export function loadStoredState(): StoredState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return migrate(parsed);
  } catch {
    return null;
  }
}

export function saveStoredState(state: StoredState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage errors */
  }
}

export function clearStoredState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
