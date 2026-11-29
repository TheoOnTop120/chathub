export interface Conversation {
  id: string;
  name: string;
  avatarColor: string;
  initials: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  online?: boolean;
  pinned?: boolean;
  archived?: boolean;
}
