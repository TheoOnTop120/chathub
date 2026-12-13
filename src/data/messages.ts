import type { Message } from "../types/message";

/** Horodatage ISO relatif à aujourd'hui, pour que les démos restent fraîches. */
function at(daysAgo: number, hour: number, minute: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export const initialMessages: Record<string, Message[]> = {
  "1": [
    {
      id: "1-1",
      conversationId: "1",
      text: "Salut ! Tu es dispo ce soir ?",
      sentAt: at(0, 17, 12),
      direction: "in",
    },
    {
      id: "1-2",
      conversationId: "1",
      text: "Oui, après 18h sans problème.",
      sentAt: at(0, 17, 14),
      direction: "out",
    },
    {
      id: "1-3",
      conversationId: "1",
      text: "Parfait, on se retrouve à 18h alors.",
      sentAt: at(0, 18, 20),
      direction: "in",
    },
    {
      id: "1-4",
      conversationId: "1",
      text: "On se retrouve à 18h ?",
      sentAt: at(0, 18, 24),
      direction: "in",
    },
  ],
  "2": [
    {
      id: "2-1",
      conversationId: "2",
      text: "La démo est prête pour demain.",
      sentAt: at(0, 16, 40),
      direction: "out",
    },
    {
      id: "2-2",
      conversationId: "2",
      text: "Super, je regarde ça.",
      sentAt: at(0, 17, 2),
      direction: "in",
    },
    {
      id: "2-3",
      conversationId: "2",
      text: "Théo: la démo est prête.",
      sentAt: at(0, 17, 51),
      direction: "in",
    },
  ],
  "3": [
    {
      id: "3-1",
      conversationId: "3",
      text: "Je t'envoie le fichier demandé.",
      sentAt: at(0, 15, 55),
      direction: "out",
    },
    {
      id: "3-2",
      conversationId: "3",
      text: "Merci pour le fichier !",
      sentAt: at(0, 16, 3),
      direction: "in",
    },
  ],
  "4": [
    {
      id: "4-1",
      conversationId: "4",
      text: "Votre demande a été prise en compte.",
      sentAt: at(1, 10, 10),
      direction: "in",
    },
    {
      id: "4-2",
      conversationId: "4",
      text: "Votre demande a été traitée.",
      sentAt: at(1, 14, 32),
      direction: "in",
    },
  ],
  "5": [
    {
      id: "5-1",
      conversationId: "5",
      text: "Tu as vu la photo ?",
      sentAt: at(1, 19, 5),
      direction: "in",
    },
    {
      id: "5-2",
      conversationId: "5",
      text: "Oui, très belle !",
      sentAt: at(1, 19, 7),
      direction: "out",
    },
  ],
  "6": [
    {
      id: "6-1",
      conversationId: "6",
      text: "À dimanche pour le repas.",
      sentAt: at(5, 12, 0),
      direction: "in",
    },
  ],
};
