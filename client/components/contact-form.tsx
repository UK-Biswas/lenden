"use client";

import { useState } from "react";
import { Mail, MapPin, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Please enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (subject.trim().length < 3) {
      setError("Please enter a subject.");
      return;
    }
    if (message.trim().length < 10) {
      setError("Please write a message of at least 10 characters.");
      return;
    }
    const body = `Name: ${name.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`;
    const mailto = `mailto:support@lenden.com?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body)}`;
    toast.success("Opening your email app to send the message to support@lenden.com");
    window.location.href = mailto;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="space-y-4">
        <Card className="p-5">
          <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-secondary">
            <Mail className="size-5" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-primary">Email support</h2>
          <p className="mt-1 text-sm text-muted">For account, order or payment questions.</p>
          <a href="mailto:support@lenden.com" className="mt-3 inline-block text-sm font-semibold text-secondary hover:underline">
            support@lenden.com
          </a>
        </Card>
        <Card className="p-5">
          <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-secondary">
            <MapPin className="size-5" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-primary">Our location</h2>
          <p className="mt-1 text-sm text-muted">
            Bechedaw.com is operated remotely from Dhaka, Bangladesh, serving buyers and sellers across
            the country.
          </p>
        </Card>
        <Card className="p-5">
          <h2 className="text-base font-semibold text-primary">Helpful links</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>• Check order status from your dashboard under <strong className="text-foreground">Purchase Requests</strong>.</li>
            <li>• Sellers can review incoming orders under <strong className="text-foreground">Buyer Requests</strong>.</li>
            <li>• Payment issues are resolved faster when you include your order ID.</li>
          </ul>
        </Card>
      </div>

      <Card className="p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-tight text-primary">Send us a message</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          Fill in the form and your email app will open with the message ready to send to our support
          inbox.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="contact-name">Your name</Label>
              <Input
                id="contact-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Full name"
                required
              />
            </div>
            <div>
              <Label htmlFor="contact-email">Email address</Label>
              <Input
                id="contact-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="contact-subject">Subject</Label>
            <Input
              id="contact-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="How can we help?"
              required
            />
          </div>
          <div>
            <Label htmlFor="contact-message">Message</Label>
            <Textarea
              id="contact-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Include your order ID if your question is about a purchase."
              rows={6}
              required
            />
          </div>
          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" variant="secondary" size="lg">
            <Send /> Compose Message
          </Button>
        </form>
      </Card>
    </div>
  );
}
