import type { Message } from "../types/message";

const today = "2026-11-29";

export const initialMessages: Record<string, Message[]> = {
  "1": [
    {
      id: "1-1",
      conversationId: "1",
      text: "Salut ! Tu es dispo ce soir ?",
      sentAt: `${today}T17:12:00`,
      direction: "in",
    },
    {
      id: "1-2",
      conversationId: "1",
      text: "Oui, après 18h sans problème.",
      sentAt: `${today}T17:14:00`,
      direction: "out",
    },
    {
      id: "1-3",
      conversationId: "1",
      text: "Parfait, on se retrouve à 18h alors.",
      sentAt: `${today}T18:20:00`,
      direction: "in",
    },
    {
      id: "1-4",
      conversationId: "1",
      text: "On se retrouve à 18h ?",
      sentAt: `${today}T18:24:00`,
      direction: "in",
    },
  ],
  "2": [
    {
      id: "2-1",
      conversationId: "2",
      text: "La démo est prête pour demain.",
      sentAt: `${today}T16:40:00`,
      direction: "out",
    },
    {
      id: "2-2",
      conversationId: "2",
      text: "Super, je regarde ça.",
      sentAt: `${today}T17:02:00`,
      direction: "in",
    },
    {
      id: "2-3",
      conversationId: "2",
      text: "Théo: la démo est prête.",
      sentAt: `${today}T17:51:00`,
      direction: "in",
    },
  ],
  "3": [
    {
      id: "3-1",
      conversationId: "3",
      text: "Je t'envoie le fichier demandé.",
      sentAt: `${today}T15:55:00`,
      direction: "out",
    },
    {
      id: "3-2",
      conversationId: "3",
      text: "Merci pour le fichier !",
      sentAt: `${today}T16:03:00`,
      direction: "in",
    },
  ],
  "4": [
    {
      id: "4-1",
      conversationId: "4",
      text: "Votre demande a été prise en compte.",
      sentAt: "2026-11-28T10:10:00",
      direction: "in",
    },
    {
      id: "4-2",
      conversationId: "4",
      text: "Votre demande a été traitée.",
      sentAt: "2026-11-28T14:32:00",
      direction: "in",
    },
  ],
  "5": [
    {
      id: "5-1",
      conversationId: "5",
      text: "Tu as vu la photo ?",
      sentAt: "2026-11-28T19:05:00",
      direction: "in",
    },
    {
      id: "5-2",
      conversationId: "5",
      text: "Oui, très belle !",
      sentAt: "2026-11-28T19:07:00",
      direction: "out",
    },
  ],
  "6": [
    {
      id: "6-1",
      conversationId: "6",
      text: "À dimanche pour le repas.",
      sentAt: "2026-11-24T12:00:00",
      direction: "in",
    },
  ],
};
