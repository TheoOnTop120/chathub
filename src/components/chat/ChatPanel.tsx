import { Avatar } from "../ui/Avatar";
import "./ChatPanel.css";
import type { Conversation } from "../../types/conversation";

interface ChatPanelProps {
  conversation: Conversation | null;
  onBack?: () => void;
  showBack?: boolean;
}

export function ChatPanel({ conversation, onBack, showBack }: ChatPanelProps) {
  if (!conversation) {
    return (
      <section className="chat-panel chat-panel--empty" aria-label="Conversation">
        <div className="chat-empty">
          <div className="chat-empty__icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="40"
              height="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <h3>ChatHub</h3>
          <p>Sélectionnez une conversation pour commencer à discuter.</p>
          <span className="chat-empty__hint">Les messages arrivent bientôt.</span>
        </div>
      </section>
    );
  }

  return (
    <section className="chat-panel" aria-label={`Conversation avec ${conversation.name}`}>
      <header className="chat-panel__header">
        {showBack && (
          <button type="button" className="chat-back" onClick={onBack} aria-label="Retour">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}
        <Avatar
          initials={conversation.initials}
          color={conversation.avatarColor}
          size="sm"
          online={conversation.online}
        />
        <div className="chat-panel__meta">
          <h3 className="chat-panel__name">{conversation.name}</h3>
          <span className="chat-panel__status">
            {conversation.online ? "En ligne" : "Hors ligne"}
          </span>
        </div>
      </header>

      <div className="chat-panel__messages" role="log" aria-live="polite">
        <div className="chat-bubble chat-bubble--in">
          <p>Bienvenue sur ChatHub. La messagerie sera disponible prochainement.</p>
          <time>09:41</time>
        </div>
        <div className="chat-bubble chat-bubble--out">
          <p>Parfait, j&apos;ai hâte !</p>
          <time>09:42</time>
        </div>
      </div>

      <form className="chat-panel__composer" onSubmit={(e) => e.preventDefault()}>
        <input
          type="text"
          className="chat-panel__input"
          placeholder="Écrire un message…"
          aria-label="Message"
          disabled
        />
        <button type="submit" className="btn" disabled>
          Envoyer
        </button>
      </form>
    </section>
  );
}
