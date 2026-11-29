import type { CSSProperties } from "react";
import "./Avatar.css";

interface AvatarProps {
  initials: string;
  color: string;
  size?: "sm" | "md" | "lg";
  online?: boolean;
}

const sizes = {
  sm: 32,
  md: 44,
  lg: 56,
};

export function Avatar({ initials, color, size = "md", online }: AvatarProps) {
  const px = sizes[size];
  return (
    <span
      className="avatar"
      style={
        {
          "--avatar-color": color,
          width: px,
          height: px,
          fontSize: Math.round(px * 0.38),
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {initials}
      {online && <span className="avatar__dot" aria-hidden="true" />}
    </span>
  );
}
