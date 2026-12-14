import React from 'react';
import { ShieldAlert, X, CheckCircle2 } from 'lucide-react';

export interface WorkspaceConfirmRequest {
  title: string;
  service: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  destructive?: boolean;
}

interface WorkspaceConfirmModalProps {
  request: WorkspaceConfirmRequest | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  request,
  onConfirm,
  onCancel,
}) => {
  if (!request) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-sky-200 overflow-hidden">
        <div className="bg-sky-950 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                request.destructive
                  ? 'bg-[#cf7166]/25 text-[#f2b8b1]'
                  : 'bg-sky-800 text-sky-200'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 block">
                {request.service} Confirmation
              </span>
              <h3 className="font-bold text-base font-['Outfit'] leading-tight">
                {request.title}
              </h3>
            </div>
          </div>

          <button
            onClick={onCancel}
            className="w-8 h-8 rounded-full bg-sky-900 hover:bg-sky-800 text-sky-200 flex items-center justify-center transition cursor-pointer"
            aria-label="Cancel action"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">{request.description}</p>

          {request.details && request.details.length > 0 && (
            <div className="bg-sky-50/70 border border-sky-200 rounded-2xl p-4 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-900 block">
                Actions to be performed in your Google account:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {request.details.map((item, idx) => (
                  <li key={idx} className="flex items-start space-x-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end space-x-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`px-5 py-2.5 rounded-xl text-white font-bold text-xs shadow-sm transition cursor-pointer ${
                request.destructive
                  ? 'bg-[#cf7166] hover:bg-[#bd6257]'
                  : 'bg-sky-700 hover:bg-sky-800'
              }`}
            >
              {request.confirmLabel || 'Confirm & Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
