/**
 * File: apps/portal/app/community/loading.tsx
 * Purpose: Next.js App Router route-transition shimmer skeleton for Canvas (`/community`).
 * Parent / Consumers: Automatically rendered while `/community` streams on slow networks.
 */

import { CanvasPageSkeleton } from "@/components/PortalSkeletons";

export default function Loading() {
  return <CanvasPageSkeleton />;
}
