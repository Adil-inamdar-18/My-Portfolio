
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { label: "Overview", href: "/admin/dashboard" },
  { label: "Projects", href: "/admin/projects" },
  { label: "Skills", href: "/admin/skills" },
  { label: "Experience", href: "/admin/experience" },
  { label: "Education", href: "/admin/education" },
  { label: "Services", href: "/admin/services" },
  { label: "Testimonials", href: "/admin/testimonials" },
  { label: "Messages", href: "/admin/messages" },
  { label: "Site Settings", href: "/admin/settings" },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full shrink-0 border-b border-white/10 bg-[#0d0d0d] p-4 lg:min-h-screen lg:w-64 lg:border-b-0 lg:border-r">
      <div className="mb-5 px-3">
        <p className="text-xs font-semibold tracking-[0.25em] text-white">
          BEYOND THE FRAME
        </p>
        <p className="mt-2 text-xs text-neutral-500">
          Administration
        </p>
      </div>

      <nav className="flex gap-2 overflow-x-auto lg:flex-col">
        {navigation.map((item) => {
          const active = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-lg px-4 py-3 text-sm transition ${
                active
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
