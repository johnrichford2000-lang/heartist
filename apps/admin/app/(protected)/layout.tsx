/**
 * File: apps/admin/app/(protected)/layout.tsx
 * Purpose: Protected route group layout wrapping EVERY administrative console page
 *          in Zero-Trust server session verification (AdminAuthGuard) along with
 *          AdminHamburgerMenu and AdminBottomNav.
 * Parent / Consumers: Child of apps/admin/app/layout.tsx; parent of all admin pages
 *                     under apps/admin/app/(protected)/**.
 */

import React from "react";
import AdminAuthGuard from "@/components/AdminAuthGuard";
import AdminHamburgerMenu from "@/components/AdminHamburgerMenu";
import AdminBottomNav from "@/components/AdminBottomNav";

/**
 * ProtectedAdminLayout guarantees no admin screen renders before server auth succeeds.
 */
export default function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminAuthGuard>
      <AdminHamburgerMenu />
      {children}
      <AdminBottomNav />
    </AdminAuthGuard>
  );
}
