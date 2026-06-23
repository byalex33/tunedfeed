import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "TunedFeed | Taste-trained video discovery",
    template: "%s | TunedFeed",
  },
  description:
    "Swipe, steer, and generate a personal YouTube-style feed from your own taste signals.",
  openGraph: {
    title: "TunedFeed",
    description: "A dark red control room for training your personal video recommendation feed.",
    siteName: "TunedFeed",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full bg-background text-foreground antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">{children}</body>
    </html>
  );
}
