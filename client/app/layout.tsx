import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import Chatbot from "@/components/chatbot/chatbot";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: {
    default: "Bechedaw.com — Buy Smart. Sell Better.",
    template: "%s | Bechedaw.com",
  },
  description:
    "Bechedaw.com is a verified community marketplace to buy and sell pre-owned goods securely with moderated listings, Stripe payments and real reviews.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${fontMono.variable}`}>
      <body>
        {children}
        <Chatbot />
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
