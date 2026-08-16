import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salticid Active Vision 3D Graph",
  description: "An evidence-aware 3D graph of jumping-spider vision, behavior, and computational synthesis.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
