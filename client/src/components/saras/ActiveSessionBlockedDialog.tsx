import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ShieldAlert, LogOut, PhoneCall } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  open: boolean;
  onClose: () => void;
  message?: string;
}

export default function ActiveSessionBlockedDialog({
  open,
  onClose,
  message,
}: Props) {
  const { logout } = useAuth();

  const handleSignOut = () => {
    logout();
    window.location.href = "/";
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-md rounded-2xl border border-[#D92D20]/30 bg-white p-6 shadow-2xl">
        <DialogHeader className="border-b border-[#E4E7EE] pb-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#D92D20]">
            <ShieldAlert size={16} />
            <span>EXAMINATION SECURITY POLICY</span>
          </div>
          <DialogTitle className="text-lg font-black text-[#1D2433] mt-1">
            Active Revalida Session Detected
          </DialogTitle>
          <DialogDescription className="text-xs text-[#667085]">
            Single-device assessment session enforcement
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-3 text-xs text-[#1D2433]">
          <div className="rounded-xl border border-[#D92D20]/20 bg-[#FEE2E2]/50 p-4 text-[#991B1B] leading-relaxed">
            <p className="font-semibold text-sm mb-1">
              Assessment In Progress On Another Workstation
            </p>
            <p>
              {message ||
                "This student account already has an active assessment session. Only one active Revalida session is allowed at a time. Please contact your Proctor if you need to transfer to another device or recover your session."}
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3 space-y-2 text-[#475569]">
            <div className="flex items-center gap-2 font-bold text-[#1D2433]">
              <PhoneCall size={14} className="text-[#2A4AA8]" />
              <span>How to Recover Your Session</span>
            </div>
            <ul className="list-disc list-inside space-y-1 pl-1 text-[11px]">
              <li>If your previous computer froze or lost power, inform your supervising Proctor.</li>
              <li>Your Proctor can safely reset your active session without losing any submitted progress.</li>
              <li>Once reset, you will immediately be able to continue from this authorized computer.</li>
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E4E7EE] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F8FAFC] transition-colors"
          >
            Acknowledge
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D92D20] px-4 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
