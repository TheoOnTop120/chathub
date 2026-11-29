import type { AppNotification } from "../types/notification";

export const demoNotifications: AppNotification[] = [
  {
    id: "n1",
    type: "message",
    title: "Nouveau message",
    body: "Alice Martin : On se retrouve à 18h ?",
    read: false,
    createdAt: "2026-11-29T18:24:00",
    conversationId: "1",
  },
  {
    id: "n2",
    type: "mention",
    title: "Mention",
    body: "Marc vous a mentionné dans Bureau — Équipe.",
    read: false,
    createdAt: "2026-11-29T17:51:00",
    conversationId: "2",
  },
  {
    id: "n3",
    type: "invite",
    title: "Invitation au groupe",
    body: "Vous avez été invité au groupe Famille.",
    read: true,
    createdAt: "2026-11-28T09:00:00",
  },
  {
    id: "n4",
    type: "system",
    title: "Mise à jour",
    body: "ChatHub a été mis à jour.",
    read: true,
    createdAt: "2026-11-27T12:00:00",
  },
];
