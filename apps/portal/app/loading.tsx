/**
 * File: apps/portal/app/loading.tsx
 * Purpose: Next.js App Router route-transition shimmer skeleton for the Member Portal Home (`/`).
 * Parent / Consumers: Automatically displayed by Next.js while `/` streams on slow networks.
 */

import { MainPageSkeleton } from "@/components/PortalSkeletons";

export default function Loading() {
  return <MainPageSkeleton />;
}
