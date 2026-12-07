import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useContext } from "react";
import { AppContext } from "../contexts/AppContext";
import { useToast } from "../hooks/useToast";
import { demoContacts } from "../data/contacts";
import { Avatar } from "../components/ui/Avatar";
import "./ContactsPage.css";
import { IconSearch } from "../components/ui/Icon";

export function ContactsPage() {
  const ctx = useContext(AppContext)!;
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = demoContacts.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.username.toLowerCase().includes(query.toLowerCase()),
  );

  const selectedContact = demoContacts.find((c) => c.id === selected);

  const startConversation = (contact: (typeof demoContacts)[number]) => {
    const existing = ctx.conversations.find((c) => c.name === contact.name);
    if (existing) {
      ctx.handleSelect(existing.id);
      navigate("/");
      return;
    }
    const newConv = {
      id: `contact-${contact.id}`,
      name: contact.name,
      avatarColor: contact.avatarColor,
      initials: contact.initials,
      lastMessage: "Nouvelle conversation",
      lastMessageAt: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      unreadCount: 0,
      online: contact.online,
    };
    ctx.setConversations([newConv, ...ctx.conversations]);
    ctx.setMessages({ ...ctx.messages, [newConv.id]: [] });
    ctx.handleSelect(newConv.id);
    showToast({ type: "success", message: `Conversation avec ${contact.name} créée.` });
    navigate("/");
  };

  return (
    <div className="contacts-page">
      <header className="contacts-page__header">
        <div className="page-heading">
          <p className="page-eyebrow">Répertoire</p>
          <h1>Contacts</h1>
        </div>
      </header>
      <div className="contacts-page__search">
        <IconSearch size={16} className="conv-list__search-icon" />
        <input
          type="search"
          className="conv-list__search-input"
          placeholder="Rechercher par pseudo…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Rechercher un contact"
        />
      </div>
      <div className="contacts-page__list">
        {filtered.length === 0 ? (
          <p className="conv-list__empty">Aucun contact trouvé.</p>
        ) : (
          filtered.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`contact-item${selected === c.id ? " contact-item--active" : ""}`}
              onClick={() => setSelected(c.id)}
              aria-label={`Contact ${c.name}, @${c.username}, ${c.online ? "en ligne" : "hors ligne"}`}
            >
              <Avatar initials={c.initials} color={c.avatarColor} size="md" online={c.online} />
              <span className="contact-item__body">
                <span className="contact-item__name">{c.name}</span>
                <span className="contact-item__username">@{c.username}</span>
              </span>
              <span
                className={`contact-item__status${c.online ? " contact-item__status--online" : ""}`}
              >
                {c.online ? "En ligne" : "Hors ligne"}
              </span>
            </button>
          ))
        )}
      </div>

      {selectedContact && (
        <div className="contact-detail">
          <Avatar
            initials={selectedContact.initials}
            color={selectedContact.avatarColor}
            size="lg"
            online={selectedContact.online}
          />
          <h2>{selectedContact.name}</h2>
          <span className="contact-detail__username">@{selectedContact.username}</span>
          <p className="contact-detail__bio">{selectedContact.bio}</p>
          <button
            type="button"
            className="btn"
            onClick={() => startConversation(selectedContact)}
            aria-label={`Démarrer une conversation avec ${selectedContact.name}`}
          >
            Démarrer une conversation
          </button>
        </div>
      )}
    </div>
  );
}
