import { useState, useCallback, useRef, useEffect } from "react";
import Cropper from "react-easy-crop";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import type { Area } from "react-easy-crop";
import { useAuth } from "@/contexts/AuthContext";
import { changePassword, updateProfile, uploadAvatar, deleteAvatar } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { UserAvatarDisplay } from "@/components/ui/user-avatar";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Loader2, KeyRound, CheckCircle2, User, Camera, Trash2, X } from "lucide-react";
import { getCroppedImageBlob } from "@/lib/crop-image";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

export function AccountPage() {
  useDocumentTitle("Account | StrudelHub");
  const { user, refresh } = useAuth();

  // Profile state
  const [usernameInput, setUsernameInput] = useState(user?.username ?? "");
  const [usernameLoading, setUsernameLoading] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [usernameSuccess, setUsernameSuccess] = useState(false);

  // Avatar state
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [avatarSuccess, setAvatarSuccess] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean up object URL on unmount or new selection
  useEffect(() => {
    return () => {
      if (cropSrc) URL.revokeObjectURL(cropSrc);
    };
  }, [cropSrc]);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      setSuccess(false);

      if (newPassword.length < 8) {
        setError("Password must be at least 8 characters");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("Passwords do not match");
        return;
      }

      setLoading(true);
      try {
        await changePassword(currentPassword, newPassword);
        setSuccess(true);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to change password",
        );
      } finally {
        setLoading(false);
      }
    },
    [currentPassword, newPassword, confirmPassword],
  );

  const handleUsernameSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setUsernameError("");
      setUsernameSuccess(false);

      const trimmed = usernameInput.trim();
      if (!/^[a-zA-Z0-9_]{1,30}$/.test(trimmed)) {
        setUsernameError(
          "1-30 characters, letters, numbers, and underscores only",
        );
        return;
      }

      setUsernameLoading(true);
      try {
        await updateProfile({ username: trimmed });
        await refresh();
        setUsernameInput(trimmed);
        setUsernameSuccess(true);
      } catch (err) {
        setUsernameError(
          err instanceof Error ? err.message : "Failed to update username",
        );
      } finally {
        setUsernameLoading(false);
      }
    },
    [usernameInput, refresh],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Reset file input so selecting the same file again triggers onChange
      e.target.value = "";

      if (file.size > MAX_FILE_SIZE) {
        setAvatarError("Image must be smaller than 5 MB");
        return;
      }

      setAvatarError("");
      setAvatarSuccess(false);

      // Revoke previous object URL
      if (cropSrc) URL.revokeObjectURL(cropSrc);

      setCropSrc(URL.createObjectURL(file));
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    },
    [cropSrc],
  );

  const handleCropComplete = useCallback(
    (_: Area, croppedAreaPixels: Area) => {
      setCroppedArea(croppedAreaPixels);
    },
    [],
  );

  const handleAvatarUpload = useCallback(async () => {
    if (!cropSrc || !croppedArea) return;

    setAvatarError("");
    setAvatarSuccess(false);
    setAvatarLoading(true);
    try {
      const blob = await getCroppedImageBlob(cropSrc, croppedArea);
      await uploadAvatar(blob);
      await refresh();
      setAvatarSuccess(true);
      URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Failed to upload avatar",
      );
    } finally {
      setAvatarLoading(false);
    }
  }, [cropSrc, croppedArea, refresh]);

  const handleCancelCrop = useCallback(() => {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
  }, [cropSrc]);

  const handleAvatarDelete = useCallback(async () => {
    setAvatarError("");
    setAvatarSuccess(false);
    setAvatarLoading(true);
    try {
      await deleteAvatar();
      await refresh();
      setAvatarSuccess(true);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Failed to delete avatar",
      );
    } finally {
      setAvatarLoading(false);
    }
  }, [refresh]);

  const inputClassName =
    "w-full rounded-lg border bg-[oklch(1_0_0_/_5%)] px-4 py-2.5 text-sm text-white placeholder-white/25 outline-none transition-colors focus:border-[oklch(0.541_0.281_293_/_40%)] focus:ring-1 focus:ring-[oklch(0.541_0.281_293_/_20%)]";

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Account
        </h1>
        <p className="text-sm text-white/35 mt-1">{user?.email}</p>
      </div>

      {/* Profile card */}
      <div
        className="rounded-xl border p-6 mb-6"
        style={{
          background: "oklch(1 0 0 / 3%)",
          borderColor: "oklch(1 0 0 / 8%)",
        }}
      >
        <h2 className="text-sm font-semibold text-white/80 mb-4">Profile</h2>

        {usernameError && (
          <div
            className="rounded-lg border px-4 py-3 text-sm mb-4"
            style={{
              background: "oklch(0.704 0.191 22 / 10%)",
              borderColor: "oklch(0.704 0.191 22 / 20%)",
              color: "oklch(0.704 0.191 22)",
            }}
          >
            {usernameError}
          </div>
        )}

        {usernameSuccess && (
          <div
            className="rounded-lg border px-4 py-3 text-sm mb-4 flex items-center gap-2"
            style={{
              background: "oklch(0.723 0.219 149 / 5%)",
              borderColor: "oklch(0.723 0.219 149 / 20%)",
              color: "oklch(0.723 0.219 149)",
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Username updated successfully
          </div>
        )}

        {avatarError && (
          <div
            className="rounded-lg border px-4 py-3 text-sm mb-4"
            style={{
              background: "oklch(0.704 0.191 22 / 10%)",
              borderColor: "oklch(0.704 0.191 22 / 20%)",
              color: "oklch(0.704 0.191 22)",
            }}
          >
            {avatarError}
          </div>
        )}

        {avatarSuccess && (
          <div
            className="rounded-lg border px-4 py-3 text-sm mb-4 flex items-center gap-2"
            style={{
              background: "oklch(0.723 0.219 149 / 5%)",
              borderColor: "oklch(0.723 0.219 149 / 20%)",
              color: "oklch(0.723 0.219 149)",
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Avatar updated successfully
          </div>
        )}

        {/* Avatar + info */}
        <div className="flex items-center gap-4 mb-6">
          <button
            type="button"
            onClick={() => user?.avatar && setAvatarPreviewOpen(true)}
            className={user?.avatar ? "cursor-pointer" : "cursor-default"}
          >
            <UserAvatarDisplay
              avatar={user?.avatar}
              username={user?.username}
              size="lg"
            />
          </button>

          <Dialog open={avatarPreviewOpen} onOpenChange={setAvatarPreviewOpen}>
            <DialogContent className="sm:max-w-xs flex flex-col items-center gap-4 bg-[oklch(0.13_0_0)] border-white/10">
              <DialogTitle className="sr-only">Avatar preview</DialogTitle>
              {user?.avatar && (
                <img
                  src={user.avatar}
                  alt={user.username}
                  className="w-48 h-48 rounded-full object-cover"
                />
              )}
              <p className="text-sm text-white/60">{user?.username}</p>
            </DialogContent>
          </Dialog>

          <div className="flex flex-col gap-1">
            <p className="text-sm text-white/80">{user?.username}</p>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileSelect}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarLoading}
              >
                <Camera className="h-3.5 w-3.5" />
                Change photo
              </Button>
              {user?.avatar && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAvatarDelete}
                  disabled={avatarLoading}
                  className="text-red-400 hover:text-red-300"
                >
                  {avatarLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Remove
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Crop UI */}
        {cropSrc && (
          <div
            className="rounded-lg border p-4 mb-6"
            style={{
              background: "oklch(1 0 0 / 2%)",
              borderColor: "oklch(1 0 0 / 10%)",
            }}
          >
            <p className="text-xs text-white/50 mb-3">
              Drag to reposition. Scroll or pinch to zoom.
            </p>
            <div className="relative w-full" style={{ height: 280 }}>
              <Cropper
                image={cropSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
              />
            </div>
            <div className="flex items-center gap-2 mt-3">
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-[oklch(0.541_0.281_293)]"
              />
            </div>
            <div className="flex items-center gap-2 mt-4">
              <Button
                type="button"
                size="sm"
                onClick={handleAvatarUpload}
                disabled={avatarLoading}
                className="h-[36px] px-4"
              >
                {avatarLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Save"
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelCrop}
                disabled={avatarLoading}
                className="h-[36px] px-4"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Username */}
        <form onSubmit={handleUsernameSubmit} className="space-y-4 max-w-sm">
          <div className="space-y-2">
            <label
              htmlFor="username"
              className="text-sm font-medium text-white/60"
            >
              Username
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              required
              maxLength={30}
              value={usernameInput}
              onChange={(e) => {
                setUsernameInput(e.target.value);
                setUsernameSuccess(false);
              }}
              className={inputClassName}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
              placeholder="Letters, numbers, and underscores"
            />
          </div>

          <Button
            type="submit"
            disabled={usernameLoading}
            size="sm"
            className="h-[42px] px-5"
          >
            {usernameLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <User className="h-4 w-4" />
                Update username
              </>
            )}
          </Button>
        </form>
      </div>

      {/* Change password card */}
      <div
        className="rounded-xl border p-6"
        style={{
          background: "oklch(1 0 0 / 3%)",
          borderColor: "oklch(1 0 0 / 8%)",
        }}
      >
        <h2 className="text-sm font-semibold text-white/80 mb-4">
          Change password
        </h2>

        {error && (
          <div
            className="rounded-lg border px-4 py-3 text-sm mb-4"
            style={{
              background: "oklch(0.704 0.191 22 / 10%)",
              borderColor: "oklch(0.704 0.191 22 / 20%)",
              color: "oklch(0.704 0.191 22)",
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            className="rounded-lg border px-4 py-3 text-sm mb-4 flex items-center gap-2"
            style={{
              background: "oklch(0.723 0.219 149 / 5%)",
              borderColor: "oklch(0.723 0.219 149 / 20%)",
              color: "oklch(0.723 0.219 149)",
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Password updated successfully
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 max-w-sm">
          <div className="space-y-2">
            <label
              htmlFor="currentPassword"
              className="text-sm font-medium text-white/60"
            >
              Current password
            </label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setSuccess(false);
              }}
              className={inputClassName}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
              placeholder="Enter current password"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="newPassword"
              className="text-sm font-medium text-white/60"
            >
              New password
            </label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setSuccess(false);
              }}
              className={inputClassName}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
              placeholder="At least 8 characters"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="confirmPassword"
              className="text-sm font-medium text-white/60"
            >
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setSuccess(false);
              }}
              className={inputClassName}
              style={{ borderColor: "oklch(1 0 0 / 10%)" }}
              placeholder="Repeat new password"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            size="sm"
            className="h-[42px] px-5"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Update password
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
