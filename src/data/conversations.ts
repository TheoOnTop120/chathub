import type { Conversation } from "../types/conversation";

/** Même base temporelle que les messages de démonstration. */
function at(daysAgo: number, hour: number, minute: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export const conversations: Conversation[] = [
  {
    id: "1",
    name: "Alice Martin",
    avatarColor: "#38e0c9",
    initials: "AM",
    lastMessage: "On se retrouve à 18h ?",
    lastMessageAt: at(0, 18, 24),
    unreadCount: 2,
    online: true,
  },
  {
    id: "2",
    name: "Bureau — Équipe",
    avatarColor: "#8da2ff",
    initials: "BE",
    lastMessage: "Théo: la démo est prête.",
    lastMessageAt: at(0, 17, 51),
    unreadCount: 0,
  },
  {
    id: "3",
    name: "Marc Dubois",
    avatarColor: "#fbbf24",
    initials: "MD",
    lastMessage: "Merci pour le fichier !",
    lastMessageAt: at(0, 16, 3),
    unreadCount: 0,
  },
  {
    id: "4",
    name: "Support ChatHub",
    avatarColor: "#4ade80",
    initials: "SC",
    lastMessage: "Votre demande a été traitée.",
    lastMessageAt: at(1, 14, 32),
    unreadCount: 1,
  },
  {
    id: "5",
    name: "Julie",
    avatarColor: "#ff6b72",
    initials: "JU",
    lastMessage: "Oui, très belle !",
    lastMessageAt: at(1, 19, 7),
    unreadCount: 0,
  },
  {
    id: "6",
    name: "Famille",
    avatarColor: "#8da2ff",
    initials: "FA",
    lastMessage: "À dimanche pour le repas.",
    lastMessageAt: at(5, 12, 0),
    unreadCount: 0,
  },
];
