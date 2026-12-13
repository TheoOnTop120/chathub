import type { AppNotification } from "../types/notification";

function at(daysAgo: number, hour: number, minute: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export const demoNotifications: AppNotification[] = [
  {
    id: "n1",
    type: "message",
    title: "Nouveau message",
    body: "Alice Martin : On se retrouve à 18h ?",
    read: false,
    createdAt: at(0, 18, 24),
    conversationId: "1",
  },
  {
    id: "n2",
    type: "mention",
    title: "Mention",
    body: "Marc vous a mentionné dans Bureau — Équipe.",
    read: false,
    createdAt: at(0, 17, 51),
    conversationId: "2",
  },
  {
    id: "n3",
    type: "invite",
    title: "Invitation au groupe",
    body: "Vous avez été invité au groupe Famille.",
    read: true,
    createdAt: at(1, 9, 0),
  },
  {
    id: "n4",
    type: "system",
    title: "Mise à jour",
    body: "ChatHub a été mis à jour.",
    read: true,
    createdAt: at(2, 12, 0),
  },
];
