import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Goshbuzz — AI CRM Connector",
  description: "Connect Momentum AMS and GoHighLevel to ChatGPT and Claude with a secure Remote MCP server.",
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  icons: { icon: "/icon.svg" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
