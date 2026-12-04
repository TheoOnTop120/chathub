import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "../ui/Avatar";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { MessageBubble } from "./MessageBubble";
import type { Conversation } from "../../types/conversation";
import type { Message } from "../../types/message";
import type { ToastType } from "../../contexts/ToastContext";
import "./ChatPanel.css";

interface ChatPanelProps {
  conversation: Conversation | null;
  messages: Message[];
  onSend: (text: string, replyTo?: string) => void;
  onDeleteMessage: (id: string) => void;
  onEditMessage: (id: string, text: string) => void;
  onReactMessage: (id: string, emoji: string) => void;
  showToast: (opts: { type?: ToastType; message: string; duration?: number }) => void;
  onBack?: () => void;
  showBack?: boolean;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function ChatPanel({
  conversation,
  messages,
  onSend,
  onDeleteMessage,
  onEditMessage,
  onReactMessage,
  showToast,
  onBack,
  showBack,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);
  const conversationId = conversation?.id ?? null;

  useEffect(() => {
    const container = messagesRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [conversationId, messages]);

  useEffect(() => {
    if (!conversation) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTyping(true);
    const t = window.setTimeout(() => setTyping(false), 1600);
    return () => window.clearTimeout(t);
  }, [conversation]);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSend(text, replyTo?.id);
    setDraft("");
    setReplyTo(null);
  };

  const items: Array<
    { type: "day"; label: string; key: string } | { type: "msg"; message: Message }
  > = [];
  let lastDay = "";
  for (const m of messages) {
    const d = new Date(m.sentAt).toDateString();
    if (d !== lastDay) {
      items.push({ type: "day", label: dayLabel(m.sentAt), key: `day-${d}` });
      lastDay = d;
    }
    items.push({ type: "msg", message: m });
  }

  const showTyping = typing && messages.length > 0;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ type: "success", message: "Message copié." });
    } catch {
      showToast({ type: "error", message: "Impossible de copier le message." });
    }
  };

  return (
    <section className="chat-panel" aria-label={`Conversation avec ${conversation.name}`}>
      <header className="chat-panel__header">
        {showBack && (
          <button
            type="button"
            className="chat-back"
            onClick={onBack}
            aria-label="Retour à la liste"
          >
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

      <div
        ref={messagesRef}
        className="chat-panel__messages"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Messages"
      >
        {items.length === 0 && !showTyping ? (
          <div className="chat-empty chat-empty--inline">
            <p>Aucun message pour le moment.</p>
            <span className="chat-empty__hint">Envoyez le premier message ci-dessous.</span>
          </div>
        ) : (
          <>
            {items.map((item) =>
              item.type === "day" ? (
                <div key={item.key} className="day-sep" role="separator">
                  <span>{item.label}</span>
                </div>
              ) : (
                <MessageBubble
                  key={item.message.id}
                  message={item.message}
                  messages={messages}
                  onReply={setReplyTo}
                  onDelete={setDeleteTarget}
                  onCopy={handleCopy}
                  onEdit={onEditMessage}
                  onReact={onReactMessage}
                />
              ),
            )}
            {showTyping && (
              <div className="chat-typing" role="status">
                <span className="sr-only">En train d'écrire</span>
                <span aria-hidden="true" />
                <span aria-hidden="true" />
                <span aria-hidden="true" />
              </div>
            )}
          </>
        )}
      </div>

      {replyTo && (
        <div className="chat-reply-preview">
          <span className="chat-reply-preview__bar" aria-hidden="true" />
          <div className="chat-reply-preview__body">
            <span className="chat-reply-preview__label">Réponse à</span>
            <span className="chat-reply-preview__text">{replyTo.text}</span>
          </div>
          <button
            type="button"
            className="chat-reply-preview__close"
            onClick={() => setReplyTo(null)}
            aria-label="Annuler la réponse"
          >
            ×
          </button>
        </div>
      )}

      <form className="chat-panel__composer" onSubmit={handleSubmit}>
        <input
          type="text"
          className="chat-panel__input"
          placeholder="Écrire un message…"
          aria-label="Message"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="btn" disabled={!draft.trim()}>
          Envoyer
        </button>
      </form>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Supprimer le message"
        message="Supprimer ce message ? Cette action est irréversible."
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (deleteTarget) onDeleteMessage(deleteTarget);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
