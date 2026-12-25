"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, Loader2, Mail, Save, ShieldCheck, Upload, UserCog } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, uploadImage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { formatDate, titleCase } from "@/lib/format";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/states";

export default function ProfileForm() {
  const { refetch } = authClient.useSession();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ user: User }>("/api/users/me", { auth: true });
      const data = res.user;
      setUser(data);
      setName(data.name || "");
      setPhone(data.phone || "");
      setAddress(data.address || "");
      setProfileImage(data.profileImage || data.image || "");
      setBusinessName(data.businessName || "");
      setBusinessDescription(data.businessDescription || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  async function handleImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG or WEBP image");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5MB or smaller");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setProfileImage(url);
      toast.success("Profile image uploaded — save changes to apply");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (name.trim().length < 2) {
      setFormError("Name must be at least 2 characters.");
      return;
    }
    if (phone.trim() && !/^[0-9+\-\s()]{6,30}$/.test(phone.trim())) {
      setFormError("Enter a valid phone number.");
      return;
    }
    if (profileImage && !/^https?:\/\//i.test(profileImage)) {
      setFormError("Profile image must be an uploaded image or valid http(s) URL.");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        profileImage: profileImage.trim(),
      };
      if (user?.role === "seller") {
        payload.businessName = businessName.trim();
        payload.businessDescription = businessDescription.trim();
      }
      const res = await apiFetch<{ user: User; message: string }>("/api/users/me", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify(payload),
      });
      setUser(res.user);
      toast.success(res.message || "Profile updated successfully");
      await refetch();
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Profile update failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Card className="space-y-4 p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
        <Card className="space-y-4 p-6">
          <Skeleton className="mx-auto size-24 rounded-full" />
          <Skeleton className="h-4 w-full" />
        </Card>
      </div>
    );
  }

  if (error || !user) {
    return <ErrorState message={error || "Profile unavailable"} onRetry={() => setRefreshKey((k) => k + 1)} />;
  }

  const avatar = profileImage || user.profileImage || user.image;

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Account settings</p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">Profile</h1>
        <p className="mt-1.5 text-sm text-muted">
          Update your contact details, profile photo and seller business information.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px] lg:items-start">
        <Card className="p-5 sm:p-6">
          <form onSubmit={save} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  required
                />
              </div>
              <div>
                <Label htmlFor="profile-email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input id="profile-email" value={user.email} disabled className="pl-9" />
                </div>
                <p className="mt-1.5 text-xs text-muted">Email is managed by your login account.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="profile-phone">Phone number</Label>
                <Input
                  id="profile-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+8801XXXXXXXXX"
                  maxLength={30}
                />
              </div>
              <div>
                <Label htmlFor="profile-image-url">Profile image URL</Label>
                <Input
                  id="profile-image-url"
                  value={profileImage}
                  onChange={(event) => setProfileImage(event.target.value)}
                  placeholder="Upload an image or paste a URL"
                  maxLength={500}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="profile-address">Address</Label>
              <Textarea
                id="profile-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Street, area, city"
                rows={3}
                maxLength={250}
              />
              <p className="mt-1.5 text-xs text-muted">
                Used to prefill your shipping address during checkout.
              </p>
            </div>

            {user.role === "seller" && (
              <div className="space-y-4 rounded-2xl border border-border bg-surface/60 p-4">
                <div>
                  <p className="text-sm font-semibold text-primary">Seller business details</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Shown on your listings and public seller profile.
                  </p>
                </div>
                <div>
                  <Label htmlFor="profile-business-name">Business / shop name</Label>
                  <Input
                    id="profile-business-name"
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    maxLength={120}
                    placeholder="Your shop name"
                  />
                </div>
                <div>
                  <Label htmlFor="profile-business-desc">Business description</Label>
                  <Textarea
                    id="profile-business-desc"
                    value={businessDescription}
                    onChange={(event) => setBusinessDescription(event.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder="Tell buyers what you sell"
                  />
                </div>
              </div>
            )}

            {formError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between border-t border-border pt-5">
              <Button type="submit" variant="secondary" disabled={saving || uploading}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRefreshKey((k) => k + 1)}
                disabled={saving}
              >
                Reset
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card className="p-6 text-center">
            <div className="relative mx-auto size-24">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt={user.name} className="size-24 rounded-full border-4 border-surface-2 object-cover" />
              ) : (
                <div className="grid size-24 place-items-center rounded-full bg-primary text-2xl font-bold text-white">
                  {(user.name || "U").slice(0, 2).toUpperCase()}
                </div>
              )}
              <label
                htmlFor="profile-image-upload"
                className="absolute -bottom-1 -right-1 grid size-9 cursor-pointer place-items-center rounded-full border-2 border-white bg-secondary text-white shadow-md transition hover:bg-secondary/90"
                title="Upload profile image"
              >
                <Camera className="size-4" />
              </label>
              <input
                id="profile-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleImage}
                disabled={uploading}
              />
            </div>
            <h2 className="mt-4 text-base font-semibold text-primary">{user.name}</h2>
            <p className="mt-0.5 text-xs text-muted">{user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge variant={user.role === "admin" ? "default" : user.role === "seller" ? "secondary" : "accent"}>
                {titleCase(user.role === "user" ? "Buyer" : user.role)}
              </Badge>
              {user.role === "seller" && (
                <Badge variant={user.sellerStatus === "approved" ? "success" : "warning"}>
                  {titleCase(user.sellerStatus || "Pending")}
                </Badge>
              )}
            </div>
            <p className="mt-4 text-xs text-muted">Member since {formatDate(user.createdAt)}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => document.getElementById("profile-image-upload")?.click()}
              disabled={uploading}
            >
              {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
              {uploading ? "Uploading..." : "Upload Photo"}
            </Button>
            <p className="mt-2 text-[11px] leading-4 text-muted">
              JPG, PNG or WEBP up to 5MB. Images are uploaded through ImgBB from the server.
            </p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <ShieldCheck className="size-4 text-secondary" /> Account security
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-muted">
              <li className="flex items-start gap-2">
                <UserCog className="mt-0.5 size-3.5 shrink-0" /> Role:
                <strong className="text-foreground">
                  {user.role === "user" ? "Buyer" : titleCase(user.role)}
                </strong>
              </li>
              <li>• Sessions and passwords are handled securely by Better Auth.</li>
              <li>• API access uses short-lived JWTs verified by the Express backend.</li>
              <li>• Role and ban changes are enforced on the server after every request.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
