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
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#D92D20]/30 bg-white p-5 sm:p-6 shadow-2xl">
        <DialogHeader className="border-b border-[#E4E7EE] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#D92D20]">
              <ShieldAlert size={18} />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-black text-[#1D2433]">
                Active Session on Another Device
              </DialogTitle>
              <DialogDescription className="text-xs text-[#667085]">
                Only one device can be signed in during an exam.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="py-4 space-y-3 text-xs text-[#1D2433]">
          <div className="rounded-xl border border-[#D92D20]/20 bg-[#FEE2E2]/50 p-3.5 text-[#991B1B] leading-relaxed">
            <p className="font-semibold text-xs sm:text-sm mb-1">
              Session Locked to Another Workstation
            </p>
            <p>
              {message ||
                "Your account already has an active exam session on another computer. Ask your proctor to reset your session if you switched workstations."}
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E7EE] bg-[#F8FAFC] p-3.5 space-y-2 text-[#475569]">
            <div className="flex items-center gap-2 font-bold text-[#1D2433]">
              <PhoneCall size={14} className="text-[#2A4AA8]" />
              <span>How to Continue</span>
            </div>
            <ul className="list-disc list-inside space-y-1 pl-1 text-[11px]">
              <li>Let your proctor know if your previous PC froze or restarted.</li>
              <li>Your proctor can reset your session without losing your uploaded work.</li>
              <li>Once reset, you can continue right away on this computer.</li>
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E4E7EE] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#E4E7EE] bg-white px-4 py-2 text-xs font-bold text-[#1D2433] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#D92D20] px-4 py-2 text-xs font-bold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
