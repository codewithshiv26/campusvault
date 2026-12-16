import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getSession } from "@/lib/session";
import "./globals.css";

// Fonts are vendored so production builds never depend on Google Fonts being
// reachable from the build machine.
const plexSans = localFont({
  src: [
    {
      path: "./fonts/ibm-plex-sans-400.woff2",
      weight: "400 600",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
});

const plexSerif = localFont({
  src: [
    { path: "./fonts/ibm-plex-serif-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-serif-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-serif-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-serif",
  display: "swap",
});

const plexMono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-500.woff2", weight: "500", style: "normal" },
  ],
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
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[3px] focus:border focus:border-brand focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
          >
            Skip to content
          </a>
          <SiteHeader user={user} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </div>
        <Toaster richColors closeButton position="top-center" />
      </body>
    </html>
  );
}
