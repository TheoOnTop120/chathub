export type NotificationType = "message" | "mention" | "invite" | "system";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  conversationId?: string;
}
