/**
 * File: packages/shared/src/components/UserAvatar.tsx
 * Purpose: Circular user avatar component with team-color ring and resilient image error fallback.
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by apps/portal and apps/admin.
 */

"use client";

import React, { useState, useEffect } from 'react';

export default function UserAvatar({ 
  src, 
  name, 
  size = "45px", 
  fontSize = "1.2rem", 
  isPrivate = false, 
  teamColor = "transparent",
  style = {}
}: any) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  let initials = "AN";
  if (!isPrivate && name) {
    const parts = name.trim().split(" ").filter(Boolean);
    initials = (parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1]?.[0] || "" : "");
  }

  const hasTeam = teamColor && teamColor !== 'none' && teamColor !== 'transparent';
  const borderStyle = hasTeam ? `2px solid ${teamColor}` : "none";
  const hasValidSrc = !imgFailed && typeof src === 'string' && src.trim().length > 10 && (src.startsWith('http') || src.startsWith('data:image/') || src.startsWith('/'));

  return (
    <div style={{
      width: size,
      height: size,
      minWidth: size,
      minHeight: size,
      borderRadius: "50%",
      overflow: "hidden",
      border: borderStyle,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#000",
      ...style
    }}>
      {hasValidSrc ? (
        <img
          src={src}
          alt={name || ""}
          onError={() => setImgFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : (
        <span style={{ 
          color: "var(--neon-yellow)", 
          fontWeight: "900", 
          fontSize: fontSize, 
          fontFamily: "var(--font-outfit)", 
          textTransform: "uppercase" 
        }}>
          {initials}
        </span>
      )}
    </div>
  );
}
