/**
 * File: apps/admin/app/(protected)/audit-logs/page.tsx
 * Purpose: Read-only Security & Administrative Audit Trail viewer inside the
 *          isolated Admin Portal. Displays append-only entries fetched through
 *          GET /api/admin/audit-logs with status filtering and live refresh.
 * Parent / Consumers: Wrapped by apps/admin/app/(protected)/layout.tsx (AdminAuthGuard)
 *                     and linked from AdminHamburgerMenu & AdminBottomNav.
 */

"use client";

import React, { useCallback, useEffect, useState } from "react";
import HeartistLogo from "@/components/HeartistLogo";
import { useVerifiedAdmin } from "@/components/AdminAuthGuard";

interface AuditLogItem {
  id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  idempotency_key: string | null;
  status: "success" | "denied" | "failed";
  created_at: string;
  metadata: Record<string, unknown>;
}

/**
 * AuditLogsPage allows authorized administrators to review security & admin actions.
 */
export default function AuditLogsPage() {
  const verifiedAdmin = useVerifiedAdmin();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLogs = useCallback(async () => {
    if (!verifiedAdmin?.accessToken) return;
    setIsLoading(true);
    setError("");

    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "all") {
        qs.set("status", statusFilter);
      }

      const res = await fetch(`/api/admin/audit-logs?${qs.toString()}`, {
        headers: {
          Authorization: `Bearer ${verifiedAdmin.accessToken}`,
        },
        cache: "no-store",
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to load audit logs. Ensure SQL migration 001 is applied.");
        setLogs([]);
        return;
      }
      setLogs(data.logs || []);
    } catch {
      setError("Network error while loading security audit logs.");
    } finally {
      setIsLoading(false);
    }
  }, [verifiedAdmin?.accessToken, statusFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const statusColors: Record<AuditLogItem["status"], { bg: string; fg: string }> = {
    success: { bg: "rgba(34, 197, 94, 0.14)", fg: "#22c55e" },
    denied: { bg: "rgba(239, 68, 68, 0.14)", fg: "#ef4444" },
    failed: { bg: "rgba(245, 158, 11, 0.14)", fg: "#f59e0b" },
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        maxWidth: "960px",
        margin: "0 auto",
        padding: "76px 18px 110px 18px",
        fontFamily: "var(--font-outfit)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "24px" }}>
        <HeartistLogo width={42} height={42} className="animated-glow-text" />
        <h1 className="glow-text-yellow" style={{ margin: "12px 0 4px 0", fontSize: "1.8rem", fontWeight: 900, textTransform: "uppercase" }}>
          Security Audit Logs
        </h1>
        <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.9rem", textAlign: "center" }}>
          Immutable record of administrative operations and access-control events (secrets redacted).
        </p>
      </div>

      {/* Filter & Refresh Controls */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "18px" }}>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {["all", "success", "denied", "failed"].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatusFilter(option)}
              style={{
                padding: "7px 14px",
                borderRadius: "999px",
                border: `1px solid ${statusFilter === option ? "var(--neon-yellow)" : "var(--border-subtle)"}`,
                background: statusFilter === option ? "var(--neon-yellow)" : "var(--card-bg)",
                color: statusFilter === option ? "#111111" : "var(--text-main)",
                fontWeight: 700,
                fontSize: "0.82rem",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              {option}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={fetchLogs}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "1px solid var(--border-subtle)",
            background: "var(--card-bg)",
            color: "var(--text-main)",
            fontWeight: 700,
            fontSize: "0.85rem",
            cursor: "pointer",
          }}
        >
          Refresh Logs
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: "14px",
            borderRadius: "10px",
            marginBottom: "16px",
            background: "rgba(239, 68, 68, 0.12)",
            border: "1px solid rgba(239, 68, 68, 0.4)",
            color: "#f87171",
            fontSize: "0.9rem",
          }}
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "32px 0" }}>
          Loading security audit records...
        </p>
      ) : logs.length === 0 ? (
        <div
          className="card"
          style={{
            padding: "32px",
            borderRadius: "14px",
            textAlign: "center",
            color: "var(--text-muted)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          No audit log entries recorded for this filter yet.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {logs.map((entry) => {
            const pill = statusColors[entry.status] || statusColors.success;
            return (
              <article
                key={entry.id}
                className="card"
                style={{
                  padding: "14px 16px",
                  borderRadius: "12px",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--card-bg)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: "999px",
                        background: pill.bg,
                        color: pill.fg,
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                      }}
                    >
                      {entry.status}
                    </span>
                    <strong style={{ color: "var(--text-main)", fontSize: "0.95rem" }}>
                      {entry.action}
                    </strong>
                    <span style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                      ({entry.target_type}
                      {entry.target_id ? ` #${entry.target_id}` : ""})
                    </span>
                  </div>
                  <time style={{ color: "var(--text-muted)", fontSize: "0.78rem" }}>
                    {new Date(entry.created_at).toLocaleString()}
                  </time>
                </div>

                <div style={{ marginTop: "6px", fontSize: "0.83rem", color: "var(--text-muted)" }}>
                  Actor: <strong style={{ color: "var(--text-main)" }}>{entry.actor_email}</strong>
                  {entry.idempotency_key ? ` • Op Key: ${entry.idempotency_key.slice(0, 18)}...` : ""}
                </div>

                {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                  <pre
                    style={{
                      marginTop: "8px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: "rgba(0,0,0,0.18)",
                      color: "var(--text-muted)",
                      fontSize: "0.75rem",
                      overflowX: "auto",
                      marginBottom: 0,
                    }}
                  >
                    {JSON.stringify(entry.metadata, null, 2)}
                  </pre>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
