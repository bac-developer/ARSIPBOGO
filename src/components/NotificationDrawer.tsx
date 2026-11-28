import { Bell, CheckCheck, FileText, X } from 'lucide-react';
import { markAllNotificationsRead, markNotificationRead } from '../services/firestoreService';
import type { AdminNotification } from '../types';
import { formatDateTime } from '../utils/formatters';

interface NotificationDrawerProps {
  open: boolean;
  notifications: AdminNotification[];
  onClose: () => void;
  onSelectDocument: (documentId: string) => void;
}

export function NotificationDrawer({
  open,
  notifications,
  onClose,
  onSelectDocument,
}: NotificationDrawerProps) {
  if (!open) return null;

  const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);

  const handleItemClick = async (notif: AdminNotification) => {
    if (!notif.isRead) {
      await markNotificationRead(notif.id);
    }
    onSelectDocument(notif.documentId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/35 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Pusat Notifikasi Dokumen Masuk"
    >
      <div className="bg-white w-full max-w-md h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Notifikasi Dokumen Masuk</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {unreadIds.length} belum dibaca · {notifications.length} total
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadIds.length > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead(unreadIds)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tandai Dibaca
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel notifikasi"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-12 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-900">Belum ada notifikasi</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Setiap dokumen baru atau revisi yang dikirim oleh guru akan muncul di sini secara
                real-time.
              </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => void handleItemClick(notif)}
                className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-start gap-3 ${
                  notif.isRead ? 'bg-white' : 'bg-blue-50/45'
                }`}
              >
                <div
                  className={`mt-0.5 p-2 rounded-lg shrink-0 ${
                    notif.isRead ? 'bg-slate-100 text-slate-500' : 'bg-[#1E3A5F] text-white'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E3A5F]">
                      {notif.eventType === 'revisi_dikirim'
                        ? 'Revisi Dokumen Masuk'
                        : 'Dokumen Baru Masuk'}
                    </span>
                    {!notif.isRead && (
                      <span className="text-[11px] font-semibold text-amber-700">Baru</span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 leading-snug">
                    {notif.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{notif.documentCategory}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono uppercase">{notif.fileType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDateTime(notif.createdAt)}
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
