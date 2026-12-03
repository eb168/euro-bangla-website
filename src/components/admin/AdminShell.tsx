"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { api, initials } from "./api";

export type Me = { id: string; name: string; email: string; role: "superadmin" | "admin" };
const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext);

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "fas fa-chart-pie", exact: true },
  { href: "/admin/customers", label: "Customers", icon: "fas fa-address-book" },
  { href: "/admin/invoices", label: "Invoices", icon: "fas fa-file-invoice" },
  { href: "/admin/team", label: "Manage Team", icon: "fas fa-users-cog", superOnly: true },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    api<{ user: Me }>("/api/admin/auth/me").then((r) => setMe(r.user)).catch(() => {});
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  const logout = async () => {
    await api("/api/admin/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/admin/login");
    router.refresh();
  };

  return (
    <div className="ea-shell">
      <div className="ea-topbar">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu"><i className="fas fa-bars" /></button>
        <strong>Euro Bangla Admin</strong>
      </div>
      <aside className={`ea-side ${open ? "open" : ""}`}>
        <div className="ea-brand">
          <img src="/assets/img/logo/euro-bangla-logo-round.jpg" alt="" />
          <div>
            <strong>Euro Bangla</strong>
            <span>Admin portal</span>
          </div>
        </div>
        <nav>
          <ul className="ea-nav">
            {NAV.filter((n) => !n.superOnly || me?.role === "superadmin").map((n) => {
              const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} className={active ? "active" : ""}>
                    <i className={n.icon} /> {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ea-side-foot">
          {me && (
            <div className="ea-user">
              <span className="ea-avatar">{initials(me.name)}</span>
              <div style={{ minWidth: 0 }}>
                <b>{me.name}</b>
                <small>{me.role === "superadmin" ? "Super admin" : "Admin"}</small>
              </div>
            </div>
          )}
          <button type="button" className="ea-btn ea-btn-ghost ea-btn-sm" onClick={logout}>
            <i className="fas fa-sign-out-alt" /> Log out
          </button>
        </div>
      </aside>
      <main className="ea-main">
        {/* Render the page right away so its data loads in parallel with /me (no waterfall). */}
        <MeContext.Provider value={me}>{children}</MeContext.Provider>
      </main>
    </div>
  );
}
