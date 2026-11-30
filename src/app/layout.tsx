import type { Metadata } from "next";
import { Header } from "@/components/layout/header";
import "./globals.css";
export const metadata: Metadata = {
  title: "Marketplace",
  description: "Browse, buy, and sell items in your neighborhood.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
