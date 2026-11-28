import { CheckCircle2, Clock, Printer, RotateCcw, XCircle } from 'lucide-react';
import { STATUS_LABELS, type DocumentStatus } from '../types';

export function DocumentStatusLabel({ status }: { status: DocumentStatus }) {
  switch (status) {
    case 'disetujui':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{STATUS_LABELS.disetujui}</span>
        </span>
      );
    case 'revisi':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>{STATUS_LABELS.revisi}</span>
        </span>
      );
    case 'ditolak':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{STATUS_LABELS.ditolak}</span>
        </span>
      );
    case 'menunggu':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
          <span>{STATUS_LABELS.menunggu}</span>
        </span>
      );
  }
}

export function PrintStatusLabel({ isPrinted }: { isPrinted: boolean }) {
  if (isPrinted) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <Printer className="w-3.5 h-3.5 shrink-0" />
        <span>Sudah Dicetak</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>Siap Dicetak</span>
    </span>
  );
}
