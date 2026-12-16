"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Mail, MessageSquare, Phone, RefreshCw, Trash2 } from "lucide-react";
import { useApiToken } from "@/lib/useApiToken";
import ConfirmDialog from "@/components/ConfirmDialog";
import styles from "./messages.module.css";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const MESSAGE_STATUSES = ["new", "in_progress", "resolved"] as const;
type MessageStatus = (typeof MESSAGE_STATUSES)[number];
type MessageFilter = "all" | MessageStatus;

const MESSAGE_FILTERS: { value: MessageFilter; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "new", label: "Nouveau" },
  { value: "in_progress", label: "En cours" },
  { value: "resolved", label: "Traité" },
];

interface ContactMessage {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: MessageStatus;
  createdAt: string;
}

const STATUS_LABELS: Record<MessageStatus, string> = {
  new: "Nouveau",
  in_progress: "En cours",
  resolved: "Traité",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminMessagesPage() {
  const { apiToken, isLoading: tokenLoading } = useApiToken();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<MessageFilter>("all");

  const fetchMessages = useCallback(async () => {
    if (!apiToken) {
      setLoading(false);
      setError("Votre session administrateur a expiré. Veuillez vous reconnecter.");
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API}/api/contact`, {
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || `Erreur ${response.status}`);
      const received: ContactMessage[] = Array.isArray(result.messages) ? result.messages : [];
      setMessages(received.map((message) => ({
        ...message,
        status: MESSAGE_STATUSES.includes(message.status) ? message.status : "new",
      })));
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "Impossible de charger les messages.");
    } finally {
      setLoading(false);
    }
  }, [apiToken]);

  const visibleMessages = activeFilter === "all"
    ? messages
    : messages.filter((message) => message.status === activeFilter);

  useEffect(() => {
    if (!tokenLoading) void fetchMessages();
  }, [fetchMessages, tokenLoading]);

  async function updateStatus(messageId: string, status: MessageStatus) {
    try {
      setUpdatingId(messageId);
      setError(null);
      const response = await fetch(`${API}/api/contact/${messageId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const result: { message?: string } = await response.json();
        throw new Error(result.message || `Erreur ${response.status}`);
      }
      const updated: ContactMessage = await response.json();
      setMessages((current) => current.map((message) => (
        message._id === messageId ? updated : message
      )));
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "Impossible de modifier le statut.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function deleteMessage() {
    if (!deleteTarget) return;
    const target = deleteTarget;

    try {
      setDeletingId(target._id);
      setError(null);
      const response = await fetch(`${API}/api/contact/${target._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (!response.ok) {
        const result: { message?: string } = await response.json();
        throw new Error(result.message || `Erreur ${response.status}`);
      }

      setMessages((current) => current.filter((message) => message._id !== target._id));
      setDeleteTarget(null);
    } catch (deleteError: unknown) {
      setError(deleteError instanceof Error ? deleteError.message : "Impossible de supprimer ce message.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce message ?"
        description={deleteTarget
          ? `Le message envoyé par ${deleteTarget.fullName} sera supprimé définitivement.`
          : undefined}
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        danger
        loading={Boolean(deleteTarget && deletingId === deleteTarget._id)}
        onConfirm={deleteMessage}
        onClose={() => {
          if (!deleteTarget || deletingId !== deleteTarget._id) setDeleteTarget(null);
        }}
      />

      <div className="page-header">
        <div>
          <h1 className="page-title">Messages clients</h1>
          <p className="page-subtitle">Messages envoyés depuis la page Contact</p>
        </div>
        <button className={styles.refreshButton} onClick={() => void fetchMessages()} disabled={loading}>
          <RefreshCw size={15} className={loading ? styles.spinning : ""} />
          Actualiser
        </button>
      </div>

      <div className={styles.filters} role="group" aria-label="Filtrer les messages par statut">
        {MESSAGE_FILTERS.map((filter) => {
          const count = filter.value === "all"
            ? messages.length
            : messages.filter((message) => message.status === filter.value).length;
          const isActive = activeFilter === filter.value;

          return (
            <button
              aria-pressed={isActive}
              className={`${styles.filterButton}${isActive ? ` ${styles.filterButtonActive}` : ""}`}
              key={filter.value}
              onClick={() => setActiveFilter(filter.value)}
              type="button"
            >
              {filter.label}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      {error && <div className={styles.errorBanner} role="alert">{error}</div>}

      {loading || tokenLoading ? (
        <div className={styles.loading}>
          <Loader2 size={28} className={styles.spinning} />
          <span>Chargement des messages…</span>
        </div>
      ) : messages.length === 0 && !error ? (
        <div className={styles.empty}>
          <MessageSquare size={28} />
          <strong>Aucun message pour le moment</strong>
          <span>Les nouveaux messages de contact apparaîtront ici.</span>
        </div>
      ) : visibleMessages.length === 0 && !error ? (
        <div className={styles.empty}>
          <MessageSquare size={28} />
          <strong>Aucun message dans ce statut</strong>
          <span>Choisissez « Tous » pour afficher tous les messages.</span>
        </div>
      ) : visibleMessages.length > 0 ? (
        <div className={styles.messageList}>
          {visibleMessages.map((message) => (
            <article className={styles.messageCard} key={message._id}>
              <div className={styles.cardHeader}>
                <div>
                  <h2>{message.subject}</h2>
                  <span className={styles.date}>{formatDate(message.createdAt)}</span>
                </div>
                <div className={styles.cardActions}>
                  <label className={styles.statusControl}>
                    <span className={styles.srOnly}>Statut du message de {message.fullName}</span>
                    <select
                      disabled={updatingId === message._id || deletingId === message._id}
                      onChange={(event) => void updateStatus(message._id, event.target.value as MessageStatus)}
                      value={message.status}
                    >
                      {MESSAGE_STATUSES.map((status) => (
                        <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                      ))}
                    </select>
                    {updatingId === message._id && <Loader2 size={14} className={styles.spinning} />}
                  </label>
                  <button
                    aria-label={`Supprimer le message de ${message.fullName}`}
                    className={styles.deleteButton}
                    disabled={deletingId === message._id || updatingId === message._id}
                    onClick={() => setDeleteTarget(message)}
                    title="Supprimer le message"
                    type="button"
                  >
                    {deletingId === message._id
                      ? <Loader2 size={16} className={styles.spinning} />
                      : <Trash2 size={16} />}
                  </button>
                </div>
              </div>

              <div className={styles.contactDetails}>
                <strong>{message.fullName}</strong>
                <a href={`mailto:${message.email}`}><Mail size={14} />{message.email}</a>
                {message.phone && <a href={`tel:${message.phone.replace(/[^\d+]/g, "")}`}><Phone size={14} />{message.phone}</a>}
              </div>

              <p className={styles.messageBody}>{message.message}</p>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
