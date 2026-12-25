import Link from "next/link";
import { ArrowLeft, Compass, Home } from "lucide-react";
import Navbar from "@/components/site-navbar";
import Footer from "@/components/site-footer";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="mx-auto max-w-lg text-center">
          <p className="select-none bg-gradient-to-br from-secondary to-accent bg-clip-text text-[7rem] font-black leading-none tracking-tighter text-transparent sm:text-[9rem]">
            404
          </p>
          <p className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-secondary">
            Page not found
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            This page seems to have been sold
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            The page you are looking for does not exist, may have been removed, or the listing is no
            longer available on the marketplace.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href="/">
              <Button variant="secondary">
                <Home /> Back to Home
              </Button>
            </Link>
            <Link href="/listings">
              <Button variant="outline">
                <Compass /> Browse Listings
              </Button>
            </Link>
          </div>
          <Link
            href="/contact"
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:underline"
          >
            <ArrowLeft className="size-3.5" /> Need help? Contact support
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
