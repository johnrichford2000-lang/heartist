/**
 * File: apps/portal/app/profile/loading.tsx
 * Purpose: Next.js App Router route-level skeleton fallback for Member Profile.
 */
import { Sk } from "@/components/PortalSkeletons";

export default function Loading() {
  return (
    <main className="main-container" style={{ maxWidth: "600px", gap: "18px", paddingTop: "32px" }} aria-busy="true" aria-label="Loading profile">
      <div className="sk-card" style={{ padding: "26px", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
        <Sk w={96} h={96} className="sk-circle" />
        <Sk w={180} h={22} />
        <Sk w={120} h={22} className="sk-pill" />
      </div>
      <div className="sk-card" style={{ padding: "22px" }}>
        <div className="sk-stack" style={{ gap: "12px" }}>
          <Sk w="100%" h={44} style={{ borderRadius: "10px" }} />
          <Sk w="100%" h={44} style={{ borderRadius: "10px" }} />
          <Sk w="100%" h={44} style={{ borderRadius: "10px" }} />
          <Sk w="100%" h={46} style={{ borderRadius: "10px" }} />
        </div>
      </div>
    </main>
  );
}
