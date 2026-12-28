"use client";

import { useState } from "react";
import { toast } from "sonner";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Please enter a valid email address");
      return;
    }
    setDone(true);
    toast.success("You are on the Bechedaw newsletter list!");
    setEmail("");
  }

  return (
    <form onSubmit={submit} className="mt-3 flex max-w-sm gap-2">
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={done ? "Subscribed — add another email" : "Enter your email"}
        aria-label="Email address"
        className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white outline-none placeholder:text-white/45 focus:border-accent"
      />
      <button
        type="submit"
        className="h-10 shrink-0 rounded-xl bg-secondary px-4 text-sm font-semibold text-white transition hover:bg-secondary/90 cursor-pointer"
      >
        Subscribe
      </button>
    </form>
  );
}
