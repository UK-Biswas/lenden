"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";

interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  message?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

interface NotificationsResponse {
  items: NotificationItem[];
  unread: number;
}

export default function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await apiFetch<NotificationsResponse>("/api/notifications?limit=10&page=1", {
        auth: true,
      });
      setItems(res.items || []);
      setUnread(res.unread || 0);
    } catch {
      // Polling errors are ignored so the header stays usable.
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => load());
    const interval = setInterval(() => load(), 30000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) load(true);
  }

  async function openNotification(item: NotificationItem) {
    setBusyId(item._id);
    try {
      if (!item.read) {
        await apiFetch(`/api/notifications/${item._id}/read`, { method: "PATCH", auth: true });
        setItems((prev) => prev.map((n) => (n._id === item._id ? { ...n, read: true } : n)));
        setUnread((count) => Math.max(0, count - 1));
      }
      setOpen(false);
      if (item.link) router.push(item.link);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open notification");
    } finally {
      setBusyId(null);
    }
  }

  async function markAll() {
    if (unread === 0) return;
    setMarkingAll(true);
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH", auth: true });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark notifications as read");
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className="relative grid size-10 place-items-center rounded-xl border border-border bg-white text-primary transition hover:bg-surface cursor-pointer"
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-secondary px-1 text-[10px] font-bold leading-5 text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-3">
            <div>
              <p className="text-sm font-bold text-primary">Notifications</p>
              <p className="text-[11px] text-muted">
                {unread > 0 ? `${unread} unread` : "You are all caught up"}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={markAll}
              disabled={markingAll || unread === 0}
            >
              {markingAll ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCheck className="size-3.5" />
              )}
              Mark all read
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted">
                <Loader2 className="size-4 animate-spin" /> Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto size-6 text-muted" />
                <p className="mt-2 text-sm font-semibold text-primary">No notifications yet</p>
                <p className="mt-1 text-xs text-muted">
                  Order, payment, listing and seller updates will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item._id}>
                    <button
                      type="button"
                      onClick={() => openNotification(item)}
                      disabled={busyId === item._id}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-surface disabled:opacity-60 cursor-pointer ${
                        item.read ? "" : "bg-secondary/5"
                      }`}
                    >
                      <span
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${
                          item.read ? "bg-transparent" : "bg-secondary"
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={`text-sm ${
                              item.read ? "font-medium text-foreground" : "font-bold text-primary"
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="shrink-0 text-[10px] text-muted">
                            {formatDate(item.createdAt, true)}
                          </span>
                        </span>
                        {item.message && (
                          <span className="mt-0.5 block text-xs leading-5 text-muted">
                            {item.message}
                          </span>
                        )}
                        {item.link && (
                          <span className="mt-1 block text-[11px] font-semibold text-secondary">
                            View details
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
