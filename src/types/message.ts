export type MessageDirection = "in" | "out";

export interface Message {
  id: string;
  conversationId: string;
  text: string;
  sentAt: string;
  direction: MessageDirection;
  replyTo?: string;
  reactions?: string[];
}
