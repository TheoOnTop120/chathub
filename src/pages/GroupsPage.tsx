import { useEffect, useState } from "react";
import { useToast } from "../hooks/useToast";
import { demoGroups } from "../data/groups";
import { demoContacts } from "../data/contacts";
import type { Group } from "../types/group";
import { Avatar } from "../components/ui/Avatar";
import "./GroupsPage.css";

const STORAGE_KEY = "chathub-groups";

function isGroup(value: unknown): value is Group {
  if (typeof value !== "object" || value === null) return false;
  const group = value as Record<string, unknown>;
  return (
    typeof group.id === "string" &&
    typeof group.name === "string" &&
    typeof group.description === "string" &&
    typeof group.avatarColor === "string" &&
    typeof group.initials === "string" &&
    Array.isArray(group.memberIds) &&
    group.memberIds.every((m) => typeof m === "string") &&
    typeof group.createdAt === "string"
  );
}

function loadGroups(): Group[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return demoGroups;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.every(isGroup) ? (parsed as Group[]) : demoGroups;
  } catch {
    return demoGroups;
  }
}

/** Petit état local persistant : aucun changement n'est fait dans lib/storage.ts. */
function usePersistentGroups() {
  const [groups, setGroups] = useState<Group[]>(loadGroups);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
    } catch {
      // Stockage indisponible : les groupes restent utilisables en mémoire.
    }
  }, [groups]);
  return [groups, setGroups] as const;
}

export function GroupsPage() {
  const { showToast } = useToast();
  const [groups, setGroups] = usePersistentGroups();
  const [selected, setSelected] = useState<string | null>(() => groups[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);

  const selectedGroup = groups.find((g) => g.id === selected);

  const toggleMember = (id: string) => {
    setMemberIds((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  };

  const createGroup = () => {
    if (!name.trim()) {
      showToast({ type: "error", message: "Le nom du groupe est requis." });
      return;
    }
    const newGroup: Group = {
      id: `g-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || "Nouveau groupe",
      avatarColor: "#8da2ff",
      initials: name.trim().slice(0, 2).toUpperCase(),
      memberIds,
      createdAt: new Date().toISOString(),
    };
    setGroups((prev) => [newGroup, ...prev]);
    setSelected(newGroup.id);
    setCreating(false);
    setName("");
    setDescription("");
    setMemberIds([]);
    showToast({ type: "success", message: "Groupe créé." });
  };

  const removeMember = (groupId: string, memberId: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, memberIds: g.memberIds.filter((m) => m !== memberId) } : g,
      ),
    );
    showToast({ type: "info", message: "Membre retiré." });
  };

  return (
    <div className="groups-page">
      <header className="groups-page__header">
        <div className="page-heading">
          <p className="page-eyebrow">Communautés</p>
          <h1>Groupes</h1>
        </div>
        <button
          type="button"
          className="btn sm"
          onClick={() => setCreating((v) => !v)}
          aria-expanded={creating}
        >
          {creating ? "Annuler" : "Nouveau groupe"}
        </button>
      </header>

      {creating && (
        <div className="group-create">
          <input
            type="text"
            className="chat-panel__input"
            placeholder="Nom du groupe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Nom du groupe"
          />
          <input
            type="text"
            className="chat-panel__input"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-label="Description"
          />
          <div className="group-create__members">
            <span className="group-create__label">Membres</span>
            {demoContacts.map((c) => (
              <label key={c.id} className="group-create__member">
                <input
                  type="checkbox"
                  checked={memberIds.includes(c.id)}
                  onChange={() => toggleMember(c.id)}
                />
                <Avatar initials={c.initials} color={c.avatarColor} size="sm" />
                <span>{c.name}</span>
              </label>
            ))}
          </div>
          <button type="button" className="btn" onClick={createGroup}>
            Créer
          </button>
        </div>
      )}

      <div className="groups-page__body">
        <div className="groups-page__list">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`group-item${selected === g.id ? " group-item--active" : ""}`}
              onClick={() => setSelected(g.id)}
              aria-label={`Groupe ${g.name}, ${g.memberIds.length} membre${g.memberIds.length > 1 ? "s" : ""}`}
            >
              <Avatar initials={g.initials} color={g.avatarColor} size="md" />
              <span className="group-item__body">
                <span className="group-item__name">{g.name}</span>
                <span className="group-item__desc">{g.description}</span>
              </span>
              <span className="group-item__count" aria-hidden="true">
                {g.memberIds.length}
              </span>
            </button>
          ))}
          {groups.length === 0 && <p className="conv-list__empty">Aucun groupe.</p>}
        </div>

        {selectedGroup && (
          <div className="group-detail">
            <Avatar initials={selectedGroup.initials} color={selectedGroup.avatarColor} size="lg" />
            <h2>{selectedGroup.name}</h2>
            <time className="sr-only" dateTime={selectedGroup.createdAt}>
              Créé le{" "}
              {new Date(selectedGroup.createdAt).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </time>
            <p className="group-detail__desc">{selectedGroup.description}</p>
            <div className="group-detail__section">
              <h3>Membres ({selectedGroup.memberIds.length})</h3>
              <ul className="group-detail__members">
                {selectedGroup.memberIds.map((mid) => {
                  const contact = demoContacts.find((c) => c.id === mid);
                  if (!contact) return null;
                  return (
                    <li key={mid} className="group-detail__member">
                      <Avatar
                        initials={contact.initials}
                        color={contact.avatarColor}
                        size="sm"
                        online={contact.online}
                      />
                      <span>{contact.name}</span>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => removeMember(selectedGroup.id, mid)}
                        aria-label={`Retirer ${contact.name} du groupe ${selectedGroup.name}`}
                      >
                        Retirer
                      </button>
                    </li>
                  );
                })}
                {selectedGroup.memberIds.length === 0 && (
                  <li className="conv-list__empty">Aucun membre.</li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
