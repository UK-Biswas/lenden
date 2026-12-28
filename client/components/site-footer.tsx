import Link from "next/link";
import { Logo } from "@/components/logo";
import NewsletterForm from "@/components/newsletter-form";

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.657l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.45-4.92 8.45-9.94z" />
  </svg>
);

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
  </svg>
);

export default function Footer() {
  return (
    <footer className="mt-20 bg-primary text-white">
      <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-6 text-white/65">
            Bechedaw.com is a trusted community marketplace to buy and sell pre-owned goods with verified sellers, moderated listings and secure payments.
          </p>
          <div className="mt-5 flex items-center gap-2">
            <a href="https://x.com" target="_blank" rel="noreferrer" aria-label="Bechedaw on X" className="grid size-9 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-secondary">
              <XIcon />
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Bechedaw on Facebook" className="grid size-9 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-secondary">
              <FacebookIcon />
            </a>
            <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Bechedaw on Instagram" className="grid size-9 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-secondary">
              <InstagramIcon />
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white/90">Quick Links</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-white/65">
            <li><Link className="transition hover:text-accent" href="/">Home</Link></li>
            <li><Link className="transition hover:text-accent" href="/listings">Browse Listings</Link></li>
            <li><Link className="transition hover:text-accent" href="/categories">Categories</Link></li>
            <li><Link className="transition hover:text-accent" href="/become-seller">Become a Seller</Link></li>
            <li><Link className="transition hover:text-accent" href="/dashboard">My Dashboard</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white/90">Company</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-white/65">
            <li><Link className="transition hover:text-accent" href="/about">About Us</Link></li>
            <li><Link className="transition hover:text-accent" href="/contact">Contact</Link></li>
            <li><Link className="transition hover:text-accent" href="/terms">Terms &amp; Conditions</Link></li>
            <li className="pt-1 text-white/50">Support: support@lenden.com</li>
            <li className="text-white/50">Dhaka, Bangladesh</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white/90">Newsletter</h3>
          <p className="mt-4 text-sm leading-6 text-white/65">
            Get fresh listings, marketplace tips and community updates in your inbox.
          </p>
          <NewsletterForm />
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/50 sm:flex-row">
          <p>© {new Date().getFullYear()} Bechedaw.com. All rights reserved.</p>
          <p>Buy Smart. Sell Better.</p>
        </div>
      </div>
    </footer>
  );
}
