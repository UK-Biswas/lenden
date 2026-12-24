"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FolderTree,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, uploadImage } from "@/lib/api";
import type { Category } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { EmptyState, ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminCategoriesView() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ categories: Category[] }>("/api/categories/all", { auth: true });
      setCategories(res.categories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load, refreshKey]);

  function openCreate() {
    setEditingId(null);
    setName("");
    setDescription("");
    setImage("");
    setIsActive(true);
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(category: Category) {
    setEditingId(category._id);
    setName(category.name);
    setDescription(category.description || "");
    setImage(category.image || "");
    setIsActive(category.isActive !== false);
    setFormError("");
    setFormOpen(true);
  }

  async function handleImageFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Only JPG, PNG, WEBP or GIF images are allowed");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5MB or smaller");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImage(url);
      toast.success("Category image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submitForm(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (name.trim().length < 2) {
      setFormError("Category name must be at least 2 characters.");
      return;
    }
    if (image.trim() && !/^https?:\/\/\S+$/i.test(image.trim())) {
      setFormError("Image must be a valid http(s) URL or left empty.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        image: image.trim(),
        isActive,
      };
      if (editingId) {
        const res = await apiFetch<{ message: string }>(`/api/categories/${editingId}`, {
          method: "PUT",
          auth: true,
          body: JSON.stringify(payload),
        });
        toast.success(res.message || "Category updated");
      } else {
        await apiFetch("/api/categories", {
          method: "POST",
          auth: true,
          body: JSON.stringify(payload),
        });
        toast.success("Category created");
      }
      setFormOpen(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save category");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/categories/${deleteTarget._id}`, {
        method: "DELETE",
        auth: true,
      });
      toast.success(res.message || "Category deleted");
      setDeleteTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete category");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Admin Dashboard</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Categories
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Create and organise marketplace categories. Inactive categories are hidden from public
            browsing but remain attached to existing listings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            <RefreshCw /> Refresh
          </Button>
          <Button variant="secondary" onClick={openCreate}>
            <Plus /> Add Category
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-6">
          <ErrorState message={error} onRetry={() => setRefreshKey((k) => k + 1)} />
        </div>
      ) : categories.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<FolderTree className="size-6" />}
            title="No categories yet"
            description="Create your first category so sellers can list products in the marketplace."
            action={
              <Button variant="secondary" onClick={openCreate}>
                <Plus /> Add Category
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <Card key={category._id} className="overflow-hidden">
              <div className="relative aspect-[16/9] bg-surface-2">
                {category.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={category.image}
                    alt={category.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="grid size-full place-items-center bg-gradient-to-br from-surface to-surface-2 text-secondary">
                    <FolderTree className="size-9" />
                  </div>
                )}
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <Badge variant={category.isActive ? "success" : "outline"}>
                    {category.isActive ? "Active" : "Hidden"}
                  </Badge>
                </div>
                <div className="absolute right-3 top-3">
                  <Badge variant="secondary">{category.listingCount ?? 0} listings</Badge>
                </div>
              </div>
              <div className="p-4">
                <h2 className="text-base font-bold text-primary">{category.name}</h2>
                <p className="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-muted">
                  {category.description || "No description provided."}
                </p>
                <div className="mt-4 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(category)}>
                    <Pencil /> Edit
                  </Button>
                  <Button
                    variant="destructive-outline"
                    size="sm"
                    disabled={(category.listingCount ?? 0) > 0}
                    title={
                      (category.listingCount ?? 0) > 0
                        ? "Categories with listings attached cannot be deleted"
                        : "Delete category"
                    }
                    onClick={() => setDeleteTarget(category)}
                  >
                    <Trash2 /> Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => !saving && !uploading && setFormOpen(false)}
        title={editingId ? "Edit category" : "Add category"}
        description={
          editingId
            ? "Update the category details shown across the marketplace."
            : "Create a new category for sellers to list products under."
        }
        className="max-w-xl"
      >
        <form onSubmit={submitForm} className="space-y-4">
          <div>
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Electronics"
              maxLength={80}
              required
            />
          </div>
          <div>
            <Label htmlFor="category-description">Description</Label>
            <Textarea
              id="category-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Short description shown on the category page"
            />
          </div>
          <div>
            <Label htmlFor="category-image">Image URL</Label>
            <Input
              id="category-image"
              value={image}
              onChange={(event) => setImage(event.target.value)}
              placeholder="https://..."
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-secondary transition hover:bg-surface">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={handleImageFile}
                  disabled={uploading}
                />
                {uploading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="size-3.5" />
                )}
                {uploading ? "Uploading..." : "Upload image"}
              </label>
              {image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt="Category preview"
                  className="size-11 rounded-lg border border-border object-cover"
                />
              )}
            </div>
          </div>
          <label className="flex items-center gap-2.5 rounded-xl border border-border bg-surface/50 px-3 py-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="size-4 accent-[var(--secondary)]"
            />
            Active (visible on public category pages)
          </label>

          {formError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={saving || uploading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={saving || uploading}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Category"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete this category?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will be permanently deleted. Categories that still have listings attached cannot be deleted.`
            : ""
        }
        confirmLabel="Delete Category"
        danger
        loading={deleting}
      />
    </div>
  );
}
