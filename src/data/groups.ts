import type { Group } from "../types/group";

export const demoGroups: Group[] = [
  {
    id: "g1",
    name: "Bureau — Équipe",
    description: "Groupe de travail de l'équipe.",
    avatarColor: "#8da2ff",
    initials: "BE",
    memberIds: ["c1", "c2", "c4"],
    createdAt: "2026-11-20T10:00:00",
  },
  {
    id: "g2",
    name: "Famille",
    description: "Groupe familial.",
    avatarColor: "#38e0c9",
    initials: "FA",
    memberIds: ["c1", "c3", "c5"],
    createdAt: "2026-11-18T14:00:00",
  },
];
