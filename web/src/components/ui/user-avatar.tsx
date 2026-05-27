import { useState, useEffect } from "react";

interface UserAvatarDisplayProps {
  avatar: string | null | undefined;
  username: string | undefined;
  size?: "sm" | "md" | "lg";
}

const sizeClasses = {
  sm: "w-6 h-6 text-xs",
  md: "w-8 h-8 text-base",
  lg: "w-12 h-12 text-2xl",
};

export function UserAvatarDisplay({
  avatar,
  username,
  size = "md",
}: UserAvatarDisplayProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatar]);
  const initial = (username || "?")[0].toUpperCase();

  if (avatar && !imgError) {
    return (
      <img
        src={avatar}
        alt={username || "Avatar"}
        className={`${sizeClasses[size]} rounded-full object-cover shrink-0`}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses[size]} rounded-full flex items-center justify-center shrink-0 select-none`}
      style={{
        background: "oklch(0.541 0.281 293 / 20%)",
        color: "white",
      }}
    >
      <span className="font-semibold text-white/80 leading-none">
        {initial}
      </span>
    </div>
  );
}
