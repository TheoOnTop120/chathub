import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../contexts/AppContext";
import { useToast } from "../hooks/useToast";
import { IconBell } from "../components/ui/Icon";
import type { AppNotification } from "../types/notification";
import "./NotificationsPage.css";

const typeLabel: Record<string, string> = {
  message: "Message",
  mention: "Mention",
  invite: "Invitation",
  system: "Système",
};

export function NotificationsPage() {
  const ctx = useContext(AppContext)!;
  const { showToast } = useToast();
  const navigate = useNavigate();
  const notifications = ctx.notifications;
  const unread = notifications.filter((n) => !n.read).length;

  const markRead = (id: string) => {
    ctx.setNotifications(notifications.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllRead = () => {
    ctx.setNotifications(notifications.map((n) => ({ ...n, read: true })));
    showToast({ type: "success", message: "Toutes les notifications marquées comme lues." });
  };

  const remove = (id: string) => {
    ctx.setNotifications(notifications.filter((n) => n.id !== id));
  };

  const clearAll = () => {
    ctx.setNotifications([]);
    showToast({ type: "info", message: "Notifications effacées." });
  };

  const openConversation = (notification: AppNotification) => {
    if (!notification.conversationId) return;
    ctx.handleSelect(notification.conversationId);
    if (!notification.read) markRead(notification.id);
    navigate("/");
  };

  return (
    <div className="notifications-page">
      <header className="notifications-page__header">
        <div className="page-heading">
          <p className="page-eyebrow">Activité</p>
          <h1>Notifications</h1>
        </div>
        <div className="notifications-page__actions">
          <button
            type="button"
            className="btn ghost sm"
            onClick={markAllRead}
            disabled={unread === 0}
          >
            Tout marquer comme lu
          </button>
          <button
            type="button"
            className="btn ghost sm"
            onClick={clearAll}
            disabled={notifications.length === 0}
          >
            Tout effacer
          </button>
        </div>
      </header>
      <p className="notifications-page__summary">
        {unread > 0 ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Aucune notification non lue"}
      </p>
      <div className="notifications-page__list">
        {notifications.length === 0 ? (
          <div className="conv-list__empty-state">
            <IconBell size={32} />
            <p className="conv-list__empty-title">Aucune notification</p>
            <p className="conv-list__empty-text">Vous êtes à jour.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`notification-item${n.read ? "" : " notification-item--unread"}`}
            >
              <div className="notification-item__body">
                <span className="notification-item__type">{typeLabel[n.type] ?? n.type}</span>
                <h3 className="notification-item__title">
                  {n.conversationId ? (
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => openConversation(n)}
                      aria-label={`Ouvrir la conversation : ${n.title}`}
                    >
                      {n.title}
                    </button>
                  ) : (
                    n.title
                  )}
                </h3>
                <p className="notification-item__text">{n.body}</p>
                <time className="notification-item__time" dateTime={n.createdAt}>
                  {new Date(n.createdAt).toLocaleString("fr-FR", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
              </div>
              <div className="notification-item__actions">
                {!n.read && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => markRead(n.id)}
                    aria-label={`Marquer comme lu : ${n.title}`}
                  >
                    Marquer comme lu
                  </button>
                )}
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => remove(n.id)}
                  aria-label={`Supprimer la notification : ${n.title}`}
                >
                  Supprimer
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
