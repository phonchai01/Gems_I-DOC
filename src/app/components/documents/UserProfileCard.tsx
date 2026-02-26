"use client";
import { User } from "lucide-react";

interface UserProfileCardProps {
  name: string;
  email: string;
}

export function UserProfileCard({ name, email }: UserProfileCardProps) {
  const initial = name.charAt(0).toUpperCase();

  return (
    <div className="glass-card-elevated rounded-2xl px-5 py-4 transition-all duration-300 hover:shadow-glow">
      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div className="relative">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-warm to-primary text-xl font-bold text-primary-foreground shadow-elevated">
            {initial || <User className="h-6 w-6" />}
          </div>
          {/* Online indicator */}
          <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-card bg-status-success shadow-sm" />
        </div>

        {/* Info */}
        <div className="flex flex-col">
          <span className="text-base font-semibold tracking-wide text-foreground">
            {name}
          </span>
          <span className="text-sm text-muted-foreground">{email}</span>
          <span className="mt-1 text-xs text-brown-muted">
            กำลังดูรายการเอกสารของตัวเอง
          </span>
        </div>
      </div>
    </div>
  );
}
