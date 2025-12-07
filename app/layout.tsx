import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Plaster Muse Studio",
  description:
    "Transform portraits into high-fashion plaster bust macro compositions with elegant cinematic lighting.",
  icons: {
    icon: "/icon.svg"
  }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
