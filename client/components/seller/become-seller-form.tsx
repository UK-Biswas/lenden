"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  ShieldCheck,
  Store,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, uploadImage } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

interface Application {
  _id: string;
  businessName: string;
  businessDescription: string;
  nidOrDocument: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface MeResponse {
  user: {
    name: string;
    email: string;
    role: "user" | "seller" | "admin";
    sellerStatus?: string | null;
    businessName?: string;
    businessDescription?: string;
  };
}

export default function BecomeSellerForm() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [me, setMe] = useState<MeResponse["user"] | null>(null);
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [businessName, setBusinessName] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [meRes, appRes] = await Promise.all([
        apiFetch<MeResponse>("/api/users/me", { auth: true }),
        apiFetch<{ application: Application | null; sellerStatus?: string | null }>(
          "/api/seller-applications/me",
          { auth: true }
        ),
      ]);
      setMe(meRes.user);
      setApplication(appRes.application);
      setBusinessName((prev) => prev || meRes.user.businessName || "");
      setBusinessDescription((prev) => prev || meRes.user.businessDescription || "");
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load seller application status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) Promise.resolve().then(load);
  }, [session, load, refreshKey]);

  useEffect(() => {
    if (!loading && me?.role === "seller" && me?.sellerStatus === "approved") {
      router.replace("/dashboard/seller");
    }
  }, [loading, me, router]);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Upload a JPG, PNG or WEBP image of your document");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Document image must be 5MB or smaller");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setDocumentUrl(url);
      toast.success("Verification document uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Document upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (businessName.trim().length < 2) {
      setFormError("Business or shop name must be at least 2 characters.");
      return;
    }
    if (businessDescription.trim().length < 10) {
      setFormError("Describe what you plan to sell in at least 10 characters.");
      return;
    }
    if (!documentUrl) {
      setFormError("Upload a verification document (NID, student ID or business document) first.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch("/api/seller-applications", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          businessName: businessName.trim(),
          businessDescription: businessDescription.trim(),
          nidOrDocument: documentUrl,
        }),
      });
      toast.success("Seller application submitted for admin review");
      setDocumentUrl("");
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Application submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  const benefits = [
    {
      icon: <Store className="size-5" />,
      title: "Your own storefront",
      text: "Publish listings with up to 6 images, pricing, condition and location details.",
    },
    {
      icon: <ShieldCheck className="size-5" />,
      title: "Verified trust",
      text: "Admin-approved sellers earn buyer confidence and can collect verified reviews.",
    },
    {
      icon: <FileCheck2 className="size-5" />,
      title: "Simple order flow",
      text: "Receive buyer requests, mark items shipped and track revenue from your dashboard.",
    },
  ];

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1fr_1.05fr] lg:items-start">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">Sell on Bechedaw</p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-primary sm:text-4xl">
            Become a verified seller
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
            Turn items you no longer need into income. Every seller is reviewed by our admin team
            before listings go live, keeping the marketplace safe for everyone.
          </p>

          <div className="mt-7 space-y-4">
            {benefits.map((benefit, index) => (
              <div key={benefit.title} className="flex items-start gap-4 rounded-2xl border border-border bg-white p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-secondary">
                  {benefit.icon}
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">
                    <span className="mr-1.5 text-xs font-bold text-secondary">0{index + 1}</span>
                    {benefit.title}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-muted">{benefit.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 rounded-2xl bg-primary p-5 text-white">
            <p className="text-sm font-semibold">How approval works</p>
            <ol className="mt-3 space-y-2 text-xs leading-5 text-white/65">
              <li>1. Create an account or sign in, then submit your business details and verification document.</li>
              <li>2. An admin reviews your application and approves or rejects it.</li>
              <li>3. Once approved, add products from your seller dashboard. Each listing is also moderated before going live.</li>
            </ol>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Badge variant="secondary">Free to apply</Badge>
            <Badge variant="secondary">Admin reviewed</Badge>
            <Badge variant="secondary">Secure Stripe payouts workflow</Badge>
          </div>
        </div>

        <div>
          {sessionPending ? (
            <Card className="space-y-4 p-6">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-11 w-full" />
            </Card>
          ) : !session ? (
            <Card className="p-6 sm:p-8">
              <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-secondary">
                <Store className="size-6" />
              </span>
              <h2 className="mt-4 text-xl font-bold tracking-tight text-primary">
                Sign in to apply
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                You need a Bechedaw account to submit a seller application and track its review status.
                New sellers can also choose the Seller tab during registration.
              </p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Link href="/login?redirect=/become-seller" className="flex-1">
                  <Button variant="secondary" size="lg" className="w-full">
                    Login to Apply
                  </Button>
                </Link>
                <Link href="/register?redirect=/become-seller" className="flex-1">
                  <Button variant="outline" size="lg" className="w-full">
                    Create Account
                  </Button>
                </Link>
              </div>
            </Card>
          ) : loading ? (
            <Card className="space-y-4 p-6">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-11 w-full" />
            </Card>
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={() => setRefreshKey((k) => k + 1)} />
          ) : me?.role === "admin" ? (
            <Card className="p-6 sm:p-8">
              <Badge>Admin</Badge>
              <h2 className="mt-3 text-xl font-bold text-primary">You are an administrator</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Admins review seller applications and manage the marketplace. You do not need a seller
                account, but you can review pending sellers from the admin dashboard.
              </p>
              <Link href="/dashboard/admin/sellers" className="mt-5 inline-block">
                <Button variant="secondary">Review Seller Requests</Button>
              </Link>
            </Card>
          ) : me?.role === "seller" && me?.sellerStatus === "approved" ? (
            <Card className="p-6 sm:p-8">
              <span className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="size-6" />
              </span>
              <Badge variant="success" className="mt-4">Approved seller</Badge>
              <h2 className="mt-2 text-xl font-bold text-primary">Your seller account is active</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                You can now publish products from your seller dashboard. Listings are reviewed by an
                admin before appearing publicly.
              </p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Link href="/dashboard/seller/listings/create">
                  <Button variant="secondary">
                    Add Your First Product <ArrowRight />
                  </Button>
                </Link>
                <Link href="/dashboard/seller">
                  <Button variant="outline">Seller Dashboard</Button>
                </Link>
              </div>
            </Card>
          ) : application?.status === "pending" ? (
            <Card className="p-6 sm:p-8">
              <span className="grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-600">
                <Clock className="size-6" />
              </span>
              <Badge variant="warning" className="mt-4">Under review</Badge>
              <h2 className="mt-2 text-xl font-bold text-primary">Application submitted</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Our admin team is reviewing your seller application. You will be able to add products
                as soon as it is approved.
              </p>
              <div className="mt-5 space-y-2 rounded-xl border border-border bg-surface p-4 text-sm">
                <p><span className="font-semibold text-primary">Business:</span> {application.businessName}</p>
                <p className="text-muted">{application.businessDescription}</p>
                <p className="text-xs text-muted">Submitted {formatDate(application.createdAt, true)}</p>
              </div>
              <div className="mt-5">
                <Link href="/dashboard/seller">
                  <Button variant="outline">Go to Seller Dashboard</Button>
                </Link>
              </div>
            </Card>
          ) : (
            <Card className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-secondary">
                    Seller application
                  </p>
                  <h2 className="mt-1 text-xl font-bold tracking-tight text-primary">
                    Tell us about your shop
                  </h2>
                </div>
                {me?.role === "seller" && me?.sellerStatus === "pending" && (
                  <Badge variant="warning">Pending verification</Badge>
                )}
              </div>

              {application?.status === "rejected" && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <p>
                    Your previous application was rejected. You can update your details and submit a
                    new application for review.
                  </p>
                </div>
              )}

              <form onSubmit={submit} className="mt-5 space-y-4">
                <div>
                  <Label htmlFor="seller-business-name">Business / shop name</Label>
                  <Input
                    id="seller-business-name"
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    placeholder="e.g. Dhaka Bookhouse"
                    maxLength={120}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="seller-description">What do you plan to sell?</Label>
                  <Textarea
                    id="seller-description"
                    value={businessDescription}
                    onChange={(event) => setBusinessDescription(event.target.value)}
                    placeholder="Describe your products, sourcing and experience (minimum 10 characters)."
                    rows={4}
                    maxLength={1000}
                    required
                  />
                </div>
                <div>
                  <Label>Verification document</Label>
                  <p className="mb-2 text-xs leading-5 text-muted">
                    Upload a photo of your NID, student ID or trade document. JPG, PNG or WEBP up to 5MB.
                  </p>
                  {documentUrl ? (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={documentUrl}
                        alt="Uploaded verification document"
                        className="size-16 rounded-lg border border-border object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-primary">Document uploaded</p>
                        <p className="truncate text-xs text-muted">{documentUrl}</p>
                      </div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setDocumentUrl("")}>
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-4 py-7 text-center transition hover:border-accent hover:bg-surface-2/50">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleFile}
                        disabled={uploading}
                      />
                      {uploading ? (
                        <>
                          <Loader2 className="size-6 animate-spin text-secondary" />
                          <span className="mt-2 text-sm font-medium text-muted">Uploading document...</span>
                        </>
                      ) : (
                        <>
                          <span className="grid size-10 place-items-center rounded-xl bg-white text-secondary shadow-sm">
                            <Upload className="size-4" />
                          </span>
                          <span className="mt-2 text-sm font-semibold text-primary">Click to upload document</span>
                          <span className="mt-1 text-xs text-muted">Uploaded securely through ImgBB</span>
                        </>
                      )}
                    </label>
                  )}
                </div>

                {formError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    {formError}
                  </p>
                )}

                <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={submitting || uploading}>
                  {submitting ? "Submitting application..." : "Submit Seller Application"}
                </Button>
              </form>

              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-secondary" />
                Your document is only used by admins to verify your identity and is not shown publicly.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
