import type { Metadata } from "next";
import "./globals.css";

import SmoothScroll from "@/components/layout/SmoothScroll";
import CustomCursor from "@/components/ui/CustomCursor";
import ScrollProgress from "@/components/ui/ScrollProgress";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface SiteSettings {
  siteName?: string;
  seo?: {
    title?: string;
    description?: string;
    keywords?: string[];
    ogImage?: {
      url?: string;
    };
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const fallbackTitle =
    "BEYOND THE FRAME | Adil Inamdar — Full Stack Developer";

  const fallbackDescription =
    "Explore Adil Inamdar's portfolio featuring full-stack development projects, creative experiments, modern web technologies, and interactive digital experiences.";

  try {
    if (!API_BASE_URL) {
      throw new Error("API URL is not configured.");
    }

    const response = await fetch(`${API_BASE_URL}/settings`, {
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      throw new Error("Unable to fetch website settings.");
    }

    const data = await response.json();
    const settings: SiteSettings = data.settings || {};

    const title = settings.seo?.title?.trim() || fallbackTitle;
    const description =
      settings.seo?.description?.trim() || fallbackDescription;

    const keywords = settings.seo?.keywords?.length
      ? settings.seo.keywords
      : [
          "Adil Inamdar",
          "Full Stack Developer",
          "MERN Stack Developer",
          "React Developer",
          "Next.js Developer",
          "Portfolio",
        ];

    const ogImage = settings.seo?.ogImage?.url?.trim();

    return {
      title,
      description,
      keywords,
      authors: [{ name: "Adil Inamdar" }],
      creator: "Adil Inamdar",
      openGraph: {
        title,
        description,
        siteName: settings.siteName || "BEYOND THE FRAME",
        type: "website",
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
      twitter: {
        card: ogImage ? "summary_large_image" : "summary",
        title,
        description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    };
  } catch (error) {
    console.error("SEO metadata error:", error);

    return {
      title: fallbackTitle,
      description: fallbackDescription,
      keywords: [
        "Adil Inamdar",
        "Full Stack Developer",
        "MERN Stack Developer",
        "React Developer",
        "Next.js Developer",
        "Portfolio",
      ],
      authors: [{ name: "Adil Inamdar" }],
      creator: "Adil Inamdar",
      openGraph: {
        title: fallbackTitle,
        description: fallbackDescription,
        type: "website",
      },
    };
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <SmoothScroll>
          <ScrollProgress />
          {children}
          <CustomCursor />
        </SmoothScroll>
      </body>
    </html>
  );
}
