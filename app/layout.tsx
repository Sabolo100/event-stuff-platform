import type { Metadata } from "next";
import { Toaster } from "react-hot-toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "Event Stuff Platform",
  description: "AI-powered event equipment rental management",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="hu">
      <body className="min-h-screen font-sans">
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
