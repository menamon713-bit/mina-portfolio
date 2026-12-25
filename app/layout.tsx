import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://mina-portfolio-pied.vercel.app"),
  title: { default: "M.A.S.H CYVEX | Build • Secure • Innovate", template: "%s | M.A.S.H CYVEX" },
  description: "M.A.S.H CYVEX — web development, application security, and network security.",
  applicationName: "M.A.S.H CYVEX",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { type: "website", locale: "ar_EG", siteName: "M.A.S.H CYVEX", title: "M.A.S.H CYVEX", description: "Web development and cybersecurity portfolio.", url: "/" }
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#08090b", colorScheme: "dark" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
