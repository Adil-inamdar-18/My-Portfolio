
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Clock3,
  ExternalLink,
  Inbox,
  LoaderCircle,
  Mail,
  MailOpen,
  MessageSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

import { apiRequest } from "@/lib/api";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";

type MessageStatus = "unread" | "read" | "replied";

interface ContactMessage {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: MessageStatus;
  createdAt: string;
  updatedAt: string;
}

interface MessagesResponse {
  success: boolean;
  count: number;
  messages: ContactMessage[];
}

interface SingleMessageResponse {
  success: boolean;
  contactMessage: ContactMessage;
}

interface UpdateMessageResponse {
  success: boolean;
  message: string;
  contactMessage: ContactMessage;
}

type FilterType = "all" | MessageStatus;

const statusStyles: Record<MessageStatus, string> = {
  unread: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  read: "bg-white/5 text-white/60 border-white/10",
  replied: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
};

const statusLabels: Record<MessageStatus, string> = {
  unread: "Unread",
  read: "Read",
  replied: "Replied",
};

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(date: string) {
  return new Date(date).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminMessagesPage() {
  const router = useRouter();

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [selectedMessage, setSelectedMessage] =
    useState<ContactMessage | null>(null);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadMessages = useCallback(async (refresh = false) => {
    try {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      await getAdminProfile();

      const response = await apiRequest<MessagesResponse>(
        "/contact/admin",
        {
          method: "GET",
          auth: true,
        }
      );

      setMessages(response.messages || []);

      setSelectedMessage((current) => {
        if (!current) return null;

        return (
          response.messages.find(
            (message) => message._id === current._id
          ) || null
        );
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load messages.";

      if (
        message.toLowerCase().includes("token") ||
        message.toLowerCase().includes("unauthorized") ||
        message.toLowerCase().includes("authorization")
      ) {
        logoutAdmin();
        router.replace("/admin/login");
        return;
      }

      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const filteredMessages = useMemo(() => {
    return messages.filter((message) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        !searchValue ||
        message.name.toLowerCase().includes(searchValue) ||
        message.email.toLowerCase().includes(searchValue) ||
        message.subject.toLowerCase().includes(searchValue) ||
        message.message.toLowerCase().includes(searchValue);

      const matchesFilter =
        activeFilter === "all" || message.status === activeFilter;

      return matchesSearch && matchesFilter;
    });
  }, [messages, search, activeFilter]);

  const stats = useMemo(() => {
    return {
      total: messages.length,
      unread: messages.filter((message) => message.status === "unread")
        .length,
      read: messages.filter((message) => message.status === "read").length,
      replied: messages.filter((message) => message.status === "replied")
        .length,
    };
  }, [messages]);

  const showSuccess = (message: string) => {
    setSuccess(message);
    window.setTimeout(() => setSuccess(""), 3000);
  };

  const selectMessage = async (message: ContactMessage) => {
    setSelectedMessage(message);
    setError("");

    try {
      const response = await apiRequest<SingleMessageResponse>(
        `/contact/admin/${message._id}`,
        {
          method: "GET",
          auth: true,
        }
      );

      setSelectedMessage(response.contactMessage);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to open message."
      );
    }
  };

  const updateStatus = async (status: MessageStatus) => {
    if (!selectedMessage) return;

    try {
      setUpdating(true);
      setError("");

      const response = await apiRequest<UpdateMessageResponse>(
        `/contact/admin/${selectedMessage._id}/status`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ status }),
        }
      );

      const updatedMessage = response.contactMessage;

      setMessages((current) =>
        current.map((message) =>
          message._id === updatedMessage._id ? updatedMessage : message
        )
      );

      setSelectedMessage(updatedMessage);
      showSuccess("Message status updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update status."
      );
    } finally {
      setUpdating(false);
    }
  };

  const deleteMessage = async () => {
    if (!selectedMessage) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete the message from ${selectedMessage.name}? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setError("");

      await apiRequest(`/contact/admin/${selectedMessage._id}`, {
        method: "DELETE",
        auth: true,
      });

      setMessages((current) =>
        current.filter((message) => message._id !== selectedMessage._id)
      );

      setSelectedMessage(null);
      showSuccess("Message deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete message."
      );
    } finally {
      setDeleting(false);
    }
  };

  const openReply = () => {
    if (!selectedMessage) return;

    const subject = selectedMessage.subject
      ? `Re: ${selectedMessage.subject}`
      : "Re: Your message";

    const mailto = `mailto:${selectedMessage.email}?subject=${encodeURIComponent(subject)}`;

    window.location.href = mailto;
  };

  const filters: {
    label: string;
    value: FilterType;
    count: number;
  }[] = [
    { label: "All messages", value: "all", count: stats.total },
    { label: "Unread", value: "unread", count: stats.unread },
    { label: "Read", value: "read", count: stats.read },
    { label: "Replied", value: "replied", count: stats.replied },
  ];

  return (
    <div className="min-h-screen bg-[#080808] p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1500px] space-y-7">

        {/* Header */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs text-white/40">
              <span>Admin</span>
              <span>/</span>
              <span className="text-white/70">Messages</span>
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Messages
            </h1>

            <p className="mt-2 text-sm text-white/40">
              Manage and respond to messages from your visitors.
            </p>
          </div>

          <button
            onClick={() => loadMessages(true)}
            disabled={refreshing || loading}
            className="flex items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/70 transition hover:bg-white/[0.08] disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* Notifications */}
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-400">
            <CheckCircleIcon />
            {success}
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Total Messages"
            value={stats.total}
            icon={<Inbox size={19} />}
          />
          <StatCard
            label="Unread"
            value={stats.unread}
            icon={<Mail size={19} />}
            accent="text-blue-400"
          />
          <StatCard
            label="Read"
            value={stats.read}
            icon={<MailOpen size={19} />}
          />
          <StatCard
            label="Replied"
            value={stats.replied}
            icon={<CheckCheck size={19} />}
            accent="text-emerald-400"
          />
        </div>

        {/* Inbox */}
        <div className="grid min-h-[650px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0d] lg:grid-cols-[380px_minmax(0,1fr)]">

          {/* Left panel */}
          <div className="flex min-h-[500px] flex-col border-b border-white/10 lg:border-b-0 lg:border-r">

            <div className="border-b border-white/10 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-medium">Inbox</h2>
                <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-xs text-white/50">
                  {filteredMessages.length} messages
                </span>
              </div>

              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search messages..."
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-white/25 focus:border-white/25"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {filters.map((filter) => (
                  <button
                    key={filter.value}
                    onClick={() => setActiveFilter(filter.value)}
                    className={`rounded-lg px-3 py-2 text-xs transition ${
                      activeFilter === filter.value
                        ? "bg-white text-black"
                        : "bg-white/[0.05] text-white/50 hover:bg-white/10"
                    }`}
                  >
                    {filter.label}
                    <span className="ml-1.5 opacity-60">
                      {filter.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Message list */}
            <div className="flex-1">
              {loading ? (
                <LoadingState text="Loading messages..." />
              ) : filteredMessages.length === 0 ? (
                <EmptyState
                  icon={<Inbox size={28} />}
                  title="No messages found"
                  description={
                    search || activeFilter !== "all"
                      ? "Try changing your search or filter."
                      : "Messages from your contact form will appear here."
                  }
                />
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {filteredMessages.map((message) => {
                    const isSelected =
                      selectedMessage?._id === message._id;

                    return (
                      <button
                        key={message._id}
                        onClick={() => selectMessage(message)}
                        className={`w-full p-5 text-left transition hover:bg-white/[0.04] ${
                          isSelected ? "bg-white/[0.06]" : ""
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-sm font-medium text-white/70">
                            {message.name.charAt(0).toUpperCase()}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-medium">
                                {message.name}
                              </p>

                              <span className="shrink-0 text-[10px] text-white/30">
                                {formatDate(message.createdAt)}
                              </span>
                            </div>

                            <p className="mt-1 truncate text-xs text-white/35">
                              {message.email}
                            </p>

                            <p className="mt-3 truncate text-sm text-white/70">
                              {message.subject || "No subject"}
                            </p>

                            <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/35">
                              {message.message}
                            </p>

                            <div className="mt-3 flex items-center justify-between">
                              <span
                                className={`rounded-md border px-2 py-1 text-[10px] ${statusStyles[message.status]}`}
                              >
                                {statusLabels[message.status]}
                              </span>

                              {message.status === "unread" && (
                                <span className="h-2 w-2 rounded-full bg-blue-400" />
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right panel */}
          <div className="flex min-h-[500px] flex-col">
            {!selectedMessage ? (
              <EmptyState
                icon={<MessageSquare size={30} />}
                title="Select a message"
                description="Choose a message from your inbox to view its complete details."
              />
            ) : (
              <>
                {/* Detail header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5 sm:p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06]">
                      <UserRound size={19} className="text-white/60" />
                    </div>

                    <div>
                      <h3 className="font-medium">
                        {selectedMessage.name}
                      </h3>
                      <p className="mt-1 text-xs text-white/40">
                        {selectedMessage.email}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={deleteMessage}
                    disabled={deleting}
                    className="flex items-center gap-2 rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                  >
                    {deleting ? (
                      <LoaderCircle size={15} className="animate-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                    Delete
                  </button>
                </div>

                {/* Detail content */}
                <div className="flex-1 p-5 sm:p-7">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`rounded-lg border px-3 py-1.5 text-xs ${statusStyles[selectedMessage.status]}`}
                    >
                      {statusLabels[selectedMessage.status]}
                    </span>

                    <span className="flex items-center gap-1.5 text-xs text-white/35">
                      <Clock3 size={13} />
                      {formatDate(selectedMessage.createdAt)}
                      {" · "}
                      {formatTime(selectedMessage.createdAt)}
                    </span>
                  </div>

                  <h2 className="mt-7 text-2xl font-semibold tracking-tight">
                    {selectedMessage.subject || "No subject"}
                  </h2>

                  <div className="mt-7 rounded-xl border border-white/[0.07] bg-white/[0.025] p-5 sm:p-6">
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <p className="text-xs font-medium uppercase tracking-wider text-white/40">
                        Message content
                      </p>

                      <span className="text-xs text-white/25">
                        From {selectedMessage.name}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap break-words text-sm leading-8 text-white/75">
                      {selectedMessage.message}
                    </p>
                  </div>

                  {/* Sender details */}
                  <div className="mt-6 rounded-xl border border-white/[0.07] p-5">
                    <p className="mb-4 text-xs font-medium uppercase tracking-wider text-white/35">
                      Sender information
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-white/30">Full name</p>
                        <p className="mt-1 text-sm text-white/80">
                          {selectedMessage.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-white/30">Email address</p>
                        <a
                          href={`mailto:${selectedMessage.email}`}
                          className="mt-1 inline-flex items-center gap-1.5 break-all text-sm text-white/80 transition hover:text-white"
                        >
                          {selectedMessage.email}
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-7">
                    <p className="mb-3 text-xs font-medium uppercase tracking-wider text-white/35">
                      Manage message
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => updateStatus("unread")}
                        disabled={
                          updating || selectedMessage.status === "unread"
                        }
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-xs text-white/60 transition hover:bg-white/[0.06] disabled:opacity-30"
                      >
                        <Mail size={15} />
                        Mark unread
                      </button>

                      <button
                        onClick={() => updateStatus("read")}
                        disabled={
                          updating || selectedMessage.status === "read"
                        }
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-xs text-white/60 transition hover:bg-white/[0.06] disabled:opacity-30"
                      >
                        <Check size={15} />
                        Mark read
                      </button>

                      <button
                        onClick={() => updateStatus("replied")}
                        disabled={
                          updating || selectedMessage.status === "replied"
                        }
                        className="flex items-center gap-2 rounded-lg border border-emerald-500/20 px-3 py-2.5 text-xs text-emerald-400 transition hover:bg-emerald-500/10 disabled:opacity-30"
                      >
                        <CheckCheck size={15} />
                        Mark replied
                      </button>
                    </div>

                    <button
                      onClick={openReply}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-medium text-black transition hover:bg-white/85 sm:w-auto"
                    >
                      <Reply size={16} />
                      Reply via Email
                      <Send size={14} />
                    </button>

                    <p className="mt-3 text-xs leading-5 text-white/25">
                      Reply opens your default email application. After
                      sending your reply, use Mark replied to update the
                      message status.
                    </p>
                  </div>
                </div>

                {updating && (
                  <div className="flex items-center gap-2 border-t border-white/10 px-6 py-3 text-xs text-white/40">
                    <LoaderCircle size={14} className="animate-spin" />
                    Updating message...
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-white/25">
          <span>BEYOND THE FRAME · Admin Panel</span>
          <span>Messages Management</span>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  accent = "text-white/60",
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0d0d0d] p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-white/40 sm:text-sm">{label}</p>
        <span className={accent}>{icon}</span>
      </div>

      <p className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
        {value}
      </p>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[400px] flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/30">
        {icon}
      </div>

      <h3 className="text-lg font-medium text-white/80">{title}</h3>

      <p className="mt-2 max-w-xs text-sm leading-6 text-white/35">
        {description}
      </p>
    </div>
  );
}

function LoadingState({ text }: { text: string }) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-white/40">
      <LoaderCircle size={25} className="animate-spin" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

function CheckCircleIcon() {
  return <CheckCheck size={16} />;
}
