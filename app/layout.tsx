import type { Metadata, Viewport } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  metadataBase: new URL("https://mina-portfolio-pied.vercel.app"),
  title: {
    default: "M.A.S.H CYVEX | مطور ويب وباحث أمن سيبراني",
    template: "%s | M.A.S.H CYVEX"
  },
  description:
    "الموقع الرسمي لـ M.A.S.H CYVEX — تطوير الويب وأمن التطبيقات والشبكات والمشاريع التقنية.",
  applicationName: "M.A.S.H CYVEX",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    siteName: "M.A.S.H CYVEX",
    title: "M.A.S.H CYVEX",
    description: "تطوير الويب وأمن التطبيقات والشبكات.",
    url: "/"
  },
  twitter: {
    card: "summary_large_image",
    title: "M.A.S.H CYVEX",
    description: "تطوير الويب وأمن التطبيقات والشبكات."
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#08090b",
  colorScheme: "dark"
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" data-theme="dark">
      <head>
        <link rel="stylesheet" href="/style.css?v=30" />
      </head>
      <body>
        {children}
        <Script src="/script.js?v=23" strategy="beforeInteractive" />
        <Script src="/chatbot.js?v=6" strategy="beforeInteractive" />
        <Script src="/public-data.js?v=9" strategy="beforeInteractive" />
        <Script src="/public-pages.js?v=3" strategy="beforeInteractive" />
        <Script src="/contact.js?v=7" strategy="beforeInteractive" />
      </body>
    </html>
  );
}
