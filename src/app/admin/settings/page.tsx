"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Save,
  RefreshCw,
  LoaderCircle,
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  Globe,
  UserRound,
  Mail,
  Share2,
  Search,
  Palette,
  FileText,
  Layout,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { getAdminProfile, logoutAdmin } from "@/lib/auth";

interface ImageAsset {
  url: string;
  publicId: string;
}

interface SocialLink {
  platform: string;
  url: string;
}

interface SiteSettings {
  siteName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroDescription: string;
  heroImage: ImageAsset;
  primaryButtonText: string;
  primaryButtonLink: string;
  secondaryButtonText: string;
  secondaryButtonLink: string;
  aboutTitle: string;
  aboutDescription: string;
  aboutImage: ImageAsset;
  aboutHighlights: string[];
  contactEmail: string;
  contactPhone: string;
  location: string;
  availabilityStatus: string;
  socialLinks: SocialLink[];
  seo: {
    title: string;
    description: string;
    keywords: string[];
    ogImage: ImageAsset;
  };
  footerText: string;
  copyrightText: string;
  theme: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
  };
  resume: {
    url: string;
    publicId: string;
    fileName: string;
  };
}

interface SettingsResponse {
  success: boolean;
  settings: Partial<SiteSettings>;
}

const emptyImage: ImageAsset = {
  url: "",
  publicId: "",
};

const defaultSettings: SiteSettings = {
  siteName: "BEYOND THE FRAME",
  tagline: "",
  heroTitle: "",
  heroSubtitle: "",
  heroDescription: "",
  heroImage: { ...emptyImage },
  primaryButtonText: "Explore My Work",
  primaryButtonLink: "#projects",
  secondaryButtonText: "Contact Me",
  secondaryButtonLink: "#contact",
  aboutTitle: "",
  aboutDescription: "",
  aboutImage: { ...emptyImage },
  aboutHighlights: [],
  contactEmail: "",
  contactPhone: "",
  location: "",
  availabilityStatus: "Available for opportunities",
  socialLinks: [],
  seo: {
    title: "",
    description: "",
    keywords: [],
    ogImage: { ...emptyImage },
  },
  footerText: "",
  copyrightText: "",
  theme: {
    primaryColor: "#8B5CF6",
    secondaryColor: "#06B6D4",
    backgroundColor: "#08080D",
  },
  resume: {
    url: "",
    publicId: "",
    fileName: "",
  },
};

const sections = [
  { id: "general", label: "General", icon: Globe },
  { id: "hero", label: "Hero Section", icon: Layout },
  { id: "about", label: "About Section", icon: UserRound },
  { id: "contact", label: "Contact", icon: Mail },
  { id: "social", label: "Social Links", icon: Share2 },
  { id: "seo", label: "SEO", icon: Search },
  { id: "footer", label: "Footer", icon: FileText },
  { id: "theme", label: "Theme", icon: Palette },
  { id: "resume", label: "Resume", icon: FileText },
];

function mergeSettings(data: Partial<SiteSettings>): SiteSettings {
  return {
    ...defaultSettings,
    ...data,
    heroImage: { ...emptyImage, ...data.heroImage },
    aboutImage: { ...emptyImage, ...data.aboutImage },
    aboutHighlights: data.aboutHighlights || [],
    socialLinks: data.socialLinks || [],
    seo: {
      ...defaultSettings.seo,
      ...data.seo,
      ogImage: {
        ...emptyImage,
        ...data.seo?.ogImage,
      },
      keywords: data.seo?.keywords || [],
    },
    theme: {
      ...defaultSettings.theme,
      ...data.theme,
    },
    resume: {
      ...defaultSettings.resume,
      ...data.resume,
    },
  };
}

export default function AdminSettingsPage() {
  const router = useRouter();

  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [activeSection, setActiveSection] = useState("general");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      await getAdminProfile();

      const response = await apiRequest<SettingsResponse>("/settings/admin", {
        method: "GET",
        auth: true,
      });

      setSettings(mergeSettings(response.settings || {}));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load settings.";

      if (
        message.toLowerCase().includes("token") ||
        message.toLowerCase().includes("unauthorized") ||
        message.toLowerCase().includes("authorization")
      ) {
        logoutAdmin();
        router.replace("/admin/login");
        return;
      }

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateField = <K extends keyof SiteSettings>(
    key: K,
    value: SiteSettings[K],
  ) => {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const updateNestedField = (
    section: "seo" | "theme" | "resume",
    key: string,
    value: string,
  ) => {
    setSettings((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [key]: value,
      },
    }));
  };

  const uploadImage = async (
    file: File,
    field: "heroImage" | "aboutImage" | "ogImage",
  ) => {
    try {
      setUploading(field);
      setError("");
      setSuccess("");

      const formData = new FormData();
      formData.append("image", file);

      const response = await apiRequest<{
        success: boolean;
        image: ImageAsset;
      }>("/upload/image", {
        method: "POST",
        auth: true,
        body: formData,
      });

      if (field === "ogImage") {
        setSettings((current) => ({
          ...current,
          seo: {
            ...current.seo,
            ogImage: response.image,
          },
        }));
      } else {
        updateField(field, response.image);
      }

      setSuccess("Image uploaded. Save settings to apply changes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading("");
    }
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await apiRequest("/settings/admin", {
        method: "PUT",
        auth: true,
        body: JSON.stringify(settings),
      });

      setSuccess("Website settings saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const updateArrayItem = (
    field: "aboutHighlights",
    index: number,
    value: string,
  ) => {
    const updated = [...settings[field]];
    updated[index] = value;
    updateField(field, updated);
  };

  const addHighlight = () => {
    updateField("aboutHighlights", [...settings.aboutHighlights, ""]);
  };

  const removeHighlight = (index: number) => {
    updateField(
      "aboutHighlights",
      settings.aboutHighlights.filter((_, i) => i !== index),
    );
  };

  const updateSocial = (
    index: number,
    key: keyof SocialLink,
    value: string,
  ) => {
    const updated = [...settings.socialLinks];
    updated[index] = {
      ...updated[index],
      [key]: value,
    };
    updateField("socialLinks", updated);
  };

  const addSocial = () => {
    updateField("socialLinks", [
      ...settings.socialLinks,
      { platform: "", url: "" },
    ]);
  };

  const removeSocial = (index: number) => {
    updateField(
      "socialLinks",
      settings.socialLinks.filter((_, i) => i !== index),
    );
  };

  const updateKeywords = (value: string) => {
    updateNestedField("seo", "keywords", value);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080808] text-white/50">
        <div className="flex items-center gap-3 text-sm">
          <LoaderCircle className="animate-spin" size={20} />
          Loading website settings...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080808] p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1450px] space-y-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 text-xs text-white/40">
              Admin / Site Settings
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Site Settings
            </h1>

            <p className="mt-2 text-sm text-white/40">
              Manage your portfolio identity and global website content.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={loadSettings}
              disabled={loading || saving}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/70 transition hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              onClick={saveSettings}
              disabled={saving || Boolean(uploading)}
              className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-medium text-black transition hover:bg-white/85 disabled:opacity-50"
            >
              {saving ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-400">
            <CheckCircle2 size={17} />
            {success}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[245px_minmax(0,1fr)]">
          {/* Sidebar */}
          <aside className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-3">
            <p className="px-3 pb-3 pt-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/30">
              Configuration
            </p>

            <nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
              {sections.map((section) => {
                const Icon = section.icon;
                const active = activeSection === section.id;

                return (
                  <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                      active
                        ? "bg-white text-black"
                        : "text-white/50 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon size={17} />
                    {section.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Content */}
          <main className="min-w-0 rounded-2xl border border-white/10 bg-[#0d0d0d] p-5 sm:p-7">
            {activeSection === "general" && (
              <Section
                title="General Information"
                description="Your website's primary identity."
              >
                <Field label="Website Name">
                  <Input
                    value={settings.siteName}
                    onChange={(v) => updateField("siteName", v)}
                    placeholder="BEYOND THE FRAME"
                  />
                </Field>
                <Field label="Tagline">
                  <Input
                    value={settings.tagline}
                    onChange={(v) => updateField("tagline", v)}
                    placeholder="Your personal tagline"
                  />
                </Field>
              </Section>
            )}

            {activeSection === "hero" && (
              <Section
                title="Hero Section"
                description="Control the first impression visitors see."
              >
                <Field label="Hero Title">
                  <Input
                    value={settings.heroTitle}
                    onChange={(v) => updateField("heroTitle", v)}
                    placeholder="Your main headline"
                  />
                </Field>
                <Field label="Hero Subtitle">
                  <Input
                    value={settings.heroSubtitle}
                    onChange={(v) => updateField("heroSubtitle", v)}
                    placeholder="Your role or speciality"
                  />
                </Field>
                <Field label="Hero Description">
                  <Textarea
                    value={settings.heroDescription}
                    onChange={(v) => updateField("heroDescription", v)}
                  />
                </Field>
                <ImageUploader
                  label="Hero Image"
                  image={settings.heroImage}
                  uploading={uploading === "heroImage"}
                  onUpload={(file) => uploadImage(file, "heroImage")}
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Primary Button Text">
                    <Input
                      value={settings.primaryButtonText}
                      onChange={(v) => updateField("primaryButtonText", v)}
                    />
                  </Field>
                  <Field label="Primary Button Link">
                    <Input
                      value={settings.primaryButtonLink}
                      onChange={(v) => updateField("primaryButtonLink", v)}
                    />
                  </Field>
                  <Field label="Secondary Button Text">
                    <Input
                      value={settings.secondaryButtonText}
                      onChange={(v) => updateField("secondaryButtonText", v)}
                    />
                  </Field>
                  <Field label="Secondary Button Link">
                    <Input
                      value={settings.secondaryButtonLink}
                      onChange={(v) => updateField("secondaryButtonLink", v)}
                    />
                  </Field>
                </div>
              </Section>
            )}

            {activeSection === "about" && (
              <Section
                title="About Section"
                description="Manage your introduction and personal highlights."
              >
                <Field label="About Title">
                  <Input
                    value={settings.aboutTitle}
                    onChange={(v) => updateField("aboutTitle", v)}
                  />
                </Field>
                <Field label="About Description">
                  <Textarea
                    value={settings.aboutDescription}
                    onChange={(v) => updateField("aboutDescription", v)}
                  />
                </Field>
                <ImageUploader
                  label="About Image"
                  image={settings.aboutImage}
                  uploading={uploading === "aboutImage"}
                  onUpload={(file) => uploadImage(file, "aboutImage")}
                />
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm text-white/70">
                      About Highlights
                    </label>
                    <button
                      onClick={addHighlight}
                      className="flex items-center gap-1 text-xs text-white/60 hover:text-white"
                    >
                      <Plus size={14} /> Add highlight
                    </button>
                  </div>
                  <div className="space-y-3">
                    {settings.aboutHighlights.map((item, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          value={item}
                          onChange={(v) =>
                            updateArrayItem("aboutHighlights", index, v)
                          }
                          placeholder="Add a highlight"
                        />
                        <IconButton onClick={() => removeHighlight(index)} />
                      </div>
                    ))}
                    {settings.aboutHighlights.length === 0 && (
                      <Hint>No highlights added yet.</Hint>
                    )}
                  </div>
                </div>
              </Section>
            )}

            {activeSection === "contact" && (
              <Section
                title="Contact Information"
                description="Details visitors can use to reach you."
              >
                <Field label="Contact Email">
                  <Input
                    type="email"
                    value={settings.contactEmail}
                    onChange={(v) => updateField("contactEmail", v)}
                    placeholder="hello@example.com"
                  />
                </Field>
                <Field label="Contact Phone">
                  <Input
                    value={settings.contactPhone}
                    onChange={(v) => updateField("contactPhone", v)}
                    placeholder="+91 ..."
                  />
                </Field>
                <Field label="Location">
                  <Input
                    value={settings.location}
                    onChange={(v) => updateField("location", v)}
                    placeholder="Nashik, India"
                  />
                </Field>
                <Field label="Availability Status">
                  <Input
                    value={settings.availabilityStatus}
                    onChange={(v) => updateField("availabilityStatus", v)}
                    placeholder="Available for opportunities"
                  />
                </Field>
              </Section>
            )}

            {activeSection === "social" && (
              <Section
                title="Social Links"
                description="Add your public profiles and portfolio links."
              >
                <div className="flex justify-end">
                  <button
                    onClick={addSocial}
                    className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-white/70 hover:bg-white/5"
                  >
                    <Plus size={15} /> Add social link
                  </button>
                </div>
                <div className="space-y-4">
                  {settings.socialLinks.map((link, index) => (
                    <div
                      key={index}
                      className="grid gap-3 rounded-xl border border-white/[0.07] p-4 sm:grid-cols-[1fr_2fr_auto]"
                    >
                      <Field label="Platform">
                        <Input
                          value={link.platform}
                          onChange={(v) => updateSocial(index, "platform", v)}
                          placeholder="GitHub"
                        />
                      </Field>
                      <Field label="Profile URL">
                        <Input
                          value={link.url}
                          onChange={(v) => updateSocial(index, "url", v)}
                          placeholder="https://..."
                        />
                      </Field>
                      <div className="flex items-end">
                        <IconButton onClick={() => removeSocial(index)} />
                      </div>
                    </div>
                  ))}
                  {settings.socialLinks.length === 0 && (
                    <Hint>No social links added yet.</Hint>
                  )}
                </div>
              </Section>
            )}

            {activeSection === "seo" && (
              <Section
                title="SEO Settings"
                description="Improve how your portfolio appears in search engines and social previews."
              >
                <Field label="SEO Title">
                  <Input
                    value={settings.seo.title}
                    onChange={(v) => updateNestedField("seo", "title", v)}
                  />
                </Field>
                <Field label="SEO Description">
                  <Textarea
                    value={settings.seo.description}
                    onChange={(v) => updateNestedField("seo", "description", v)}
                  />
                </Field>
                <Field label="Keywords (comma separated)">
                  <Input
                    value={settings.seo.keywords.join(", ")}
                    onChange={(v) =>
                      updateKeywords(
                        v
                          .split(",")
                          .map((item) => item.trim())
                          .filter(Boolean)
                          .join(", "),
                      )
                    }
                    placeholder="developer, portfolio, react"
                  />
                </Field>
                <ImageUploader
                  label="Open Graph Image"
                  image={settings.seo.ogImage}
                  uploading={uploading === "ogImage"}
                  onUpload={(file) => uploadImage(file, "ogImage")}
                />
              </Section>
            )}

            {activeSection === "footer" && (
              <Section
                title="Footer Settings"
                description="Customize the bottom section of your website."
              >
                <Field label="Footer Text">
                  <Textarea
                    value={settings.footerText}
                    onChange={(v) => updateField("footerText", v)}
                  />
                </Field>
                <Field label="Copyright Text">
                  <Input
                    value={settings.copyrightText}
                    onChange={(v) => updateField("copyrightText", v)}
                    placeholder="© 2026 BEYOND THE FRAME"
                  />
                </Field>
              </Section>
            )}

            {activeSection === "theme" && (
              <Section
                title="Theme Configuration"
                description="Manage the global brand colors."
              >
                <ColorField
                  label="Primary Color"
                  value={settings.theme.primaryColor}
                  onChange={(v) =>
                    updateNestedField("theme", "primaryColor", v)
                  }
                />
                <ColorField
                  label="Secondary Color"
                  value={settings.theme.secondaryColor}
                  onChange={(v) =>
                    updateNestedField("theme", "secondaryColor", v)
                  }
                />
                <ColorField
                  label="Background Color"
                  value={settings.theme.backgroundColor}
                  onChange={(v) =>
                    updateNestedField("theme", "backgroundColor", v)
                  }
                />
                <div className="mt-6 rounded-xl border border-white/10 p-5">
                  <p className="mb-4 text-xs text-white/40">Color preview</p>
                  <div className="flex flex-wrap gap-3">
                    {Object.entries(settings.theme).map(([label, color]) => (
                      <div key={label} className="flex items-center gap-2">
                        <span
                          className="h-8 w-8 rounded-lg border border-white/10"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-xs text-white/50">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Section>
            )}

            {activeSection === "resume" && (
              <Section
                title="Resume Settings"
                description="Set the public URL of your downloadable resume."
              >
                <Field label="Resume File Name">
                  <Input
                    value={settings.resume.fileName}
                    onChange={(v) => updateNestedField("resume", "fileName", v)}
                    placeholder="Adil-Inamdar-Resume.pdf"
                  />
                </Field>
                <Field label="Resume URL">
                  <Input
                    value={settings.resume.url}
                    onChange={(v) => updateNestedField("resume", "url", v)}
                    placeholder="https://..."
                  />
                </Field>
                <Field label="Resume Public ID (optional)">
                  <Input
                    value={settings.resume.publicId}
                    onChange={(v) => updateNestedField("resume", "publicId", v)}
                    placeholder="Cloudinary public ID"
                  />
                </Field>
                <Hint>
                  Resume file upload is not included here because the current
                  backend upload endpoint accepts images only. Paste a hosted
                  PDF URL instead.
                </Hint>
                {settings.resume.url && (
                  <a
                    href={settings.resume.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-white/70 underline underline-offset-4 hover:text-white"
                  >
                    View current resume
                  </a>
                )}
              </Section>
            )}

            <div className="mt-10 flex justify-end border-t border-white/10 pt-6">
              <button
                onClick={saveSettings}
                disabled={saving || Boolean(uploading)}
                className="flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-medium text-black transition hover:bg-white/85 disabled:opacity-50"
              >
                {saving ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                Save Settings
              </button>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-7">
      <div className="border-b border-white/10 pb-5">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-white/40">{description}</p>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm text-white/65">{label}</label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-white/30"
    />
  );
}

function Textarea({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <textarea
      rows={5}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-white/25 focus:border-white/30"
    />
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs leading-5 text-white/30">{children}</p>;
}

function IconButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
      aria-label="Remove item"
    >
      <Trash2 size={16} />
    </button>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-3">
        <input
          type="color"
          value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#000000"}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 w-14 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1"
        />
        <Input value={value} onChange={onChange} placeholder="#FFFFFF" />
      </div>
    </Field>
  );
}

function ImageUploader({
  label,
  image,
  uploading,
  onUpload,
}: {
  label: string;
  image: ImageAsset;
  uploading: boolean;
  onUpload: (file: File) => void;
}) {
  return (
    <div className="space-y-3">
      <label className="text-sm text-white/65">{label}</label>

      {image.url ? (
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
          <img
            src={image.url}
            alt={label}
            className="h-48 w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-white/30">
          <ImageIcon size={25} />
          <span className="text-xs">No image uploaded</span>
        </div>
      )}

      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-xs text-white/65 transition hover:bg-white/[0.06]">
        {uploading ? (
          <LoaderCircle size={15} className="animate-spin" />
        ) : (
          <Upload size={15} />
        )}
        {uploading ? "Uploading..." : "Upload Image"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          disabled={uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onUpload(file);
            event.target.value = "";
          }}
        />
      </label>
      <p className="text-xs text-white/25">
        JPG, PNG, WEBP or AVIF · Maximum 5 MB
      </p>
    </div>
  );
}
