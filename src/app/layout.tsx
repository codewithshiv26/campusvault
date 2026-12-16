import type { Metadata, Viewport } from "next";
import {
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  IBM_Plex_Serif,
} from "next/font/google";
import { Toaster } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getSession } from "@/lib/session";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const plexSerif = IBM_Plex_Serif({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-serif",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

// The header renders the signed-in user on every page and almost every page
// reads the database. Rendering dynamically is both correct and required so
// `next build` never depends on a reachable production database.
export const dynamic = "force-dynamic";

const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "CampusVault — a shared archive of papers, notes and lab files",
    template: "%s · CampusVault",
  },
  description:
    "A student-run archive of previous year question papers, notes, test papers and lab files for every college, branch and semester. Search, download and contribute.",
  keywords: [
    "PYQ",
    "previous year question papers",
    "college notes",
    "semester notes",
    "important questions",
    "engineering notes",
    "CampusVault",
  ],
  openGraph: {
    type: "website",
    siteName: "CampusVault",
    title: "CampusVault — a shared archive of papers, notes and lab files",
    description:
      "Search and download PYQs, notes, test papers and lab files for every semester. Contribute your own and help your batch.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "CampusVault — a shared archive of papers, notes and lab files",
    description:
      "A student-run archive of PYQs, notes and lab files for every semester.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1416" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  const user = session
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
        avatarUrl: session.user.avatarUrl,
      }
    : null;

  return (
    <html
      lang="en"
      className={`${plexSans.variable} ${plexSerif.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <div className="flex min-h-screen flex-col">
          <SiteHeader user={user} />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </div>
        <Toaster richColors closeButton position="top-center" />
      </body>
    </html>
  );
}
