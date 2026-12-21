/**
 * File: apps/portal/app/login/page.tsx
 * Purpose: Member-only authentication, registration, email verification, and password
 *          recovery page for the public Member Portal (@heartist/portal).
 *          Contains zero administrative elevation or admin invite handling; admins
 *          authenticate exclusively on the separate Admin Portal (@heartist/admin).
 * Parent / Consumers: Mounted by apps/portal/app/layout.tsx at route `/login`.
 */

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import HeartistLogo from "@/components/HeartistLogo";
import { supabase, createEphemeralClient } from "@/lib/supabase";
import { fetchSystemSetting } from "@/lib/fusionSync";
import CustomDropdown from "@/components/CustomDropdown";
import BadgeIcon, { getBadgeDefinition } from "@/components/BadgeIcon";
import OtpCodeInput from "@/components/OtpCodeInput";

const DEFAULT_AVATAR = "https://zdnmideipijqfehgzmos.supabase.co/storage/v1/object/public/avatars/default_avatar.jpg";
const ROLES = [
  { id: "first-timer", title: "First-timer", label: "First-timer", color: "#22C55E" },
  { id: "camp-veteran", title: "Camp Veteran", label: "Camp Veteran", color: "#F59E0B" },
  { id: "supporter", title: "Supporter", label: "Supporter", color: "#EC4899" },
];

/**
 * Standard high-contrast eye / eye-off toggle icon for password visibility controls.
 */
const PasswordEye = ({ show }: { show: boolean }) => (
  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
    {show ? (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    ) : (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )}
  </span>
);

export function calculateAge(birthDateString: string): number {
  if (!birthDateString) return 0;
  const birth = new Date(birthDateString);
  if (isNaN(birth.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

import { formatCapitalizedName, formatFullName } from "@/utils/formatName";
import { validatePasswordStrength } from "@/utils/passwordValidation";
export { formatCapitalizedName };

const CriteriaCheck = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const CriteriaDot = () => (
  <svg width="6" height="6" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="12" r="10" />
  </svg>
);

/**
 * Official four-color Google "G" emblem for the Continue with Google button.
 */
const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.28 14.3A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.3V6.6H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4-3.1z" />
    <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z" />
  </svg>
);


export default function LoginPage() {
  const [activeTab, setActiveTab] = useState<"login" | "register" | "verify" | "complete_profile">("login");
  // Two-step registration progress (1: Profile Photo & Basic Info, 2: Email, Badge, Password & Terms)
  const [registerStep, setRegisterStep] = useState<1 | 2>(1);
  // Active Google OAuth user awaiting first-time profile completion (Birthday, Badge, Terms)
  const [oauthPendingUser, setOauthPendingUser] = useState<any>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isCompletingOAuth, setIsCompletingOAuth] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [verificationCode, setVerificationCode] = useState("");

  // Loading states
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Guidelines & Terms of Service
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [showGuidelinesModal, setShowGuidelinesModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // Forgot Password modal state
  const [showForgotPwdModal, setShowForgotPwdModal] = useState(false);
  const [forgotStep, setForgotStep] = useState<"request" | "verify">("request");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [showForgotNewPwd, setShowForgotNewPwd] = useState(false);
  const [showForgotConfirmPwd, setShowForgotConfirmPwd] = useState(false);
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotCodeExpiry, setForgotCodeExpiry] = useState(120);
  const [forgotResendCooldown, setForgotResendCooldown] = useState(60);
  const [isForgotResending, setIsForgotResending] = useState(false);

  // Change Email Address modal state
  const [showChangeEmailModal, setShowChangeEmailModal] = useState(false);
  const [changeEmailStep, setChangeEmailStep] = useState<"auth" | "new_email" | "verify">("auth");
  const [changeCurrentEmail, setChangeCurrentEmail] = useState("");
  const [changeCurrentPassword, setChangeCurrentPassword] = useState("");
  const [changeNewEmail, setChangeNewEmail] = useState("");
  const [changeEmailCode, setChangeEmailCode] = useState("");
  const [showChangeCurrentPwd, setShowChangeCurrentPwd] = useState(false);
  const [isChangeEmailLoading, setIsChangeEmailLoading] = useState(false);
  const [changeEmailError, setChangeEmailError] = useState("");
  const [changeEmailMessage, setChangeEmailMessage] = useState("");
  const [changeEmailCodeExpiry, setChangeEmailCodeExpiry] = useState(120);
  const [changeEmailResendCooldown, setChangeEmailResendCooldown] = useState(60);
  const [isChangeEmailResending, setIsChangeEmailResending] = useState(false);

  // Verification timers (2-minute code expiration, 1-minute resend cooldown)
  const [codeExpiry, setCodeExpiry] = useState(120);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    let timer: any = null;
    if (activeTab === "verify") {
      timer = setInterval(() => {
        setCodeExpiry((prev) => (prev > 0 ? prev - 1 : 0));
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeTab]);

  useEffect(() => {
    let timer: any = null;
    if (showForgotPwdModal && forgotStep === "verify") {
      timer = setInterval(() => {
        setForgotCodeExpiry((prev) => (prev > 0 ? prev - 1 : 0));
        setForgotResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showForgotPwdModal, forgotStep]);

  useEffect(() => {
    let timer: any = null;
    if (showChangeEmailModal && changeEmailStep === "verify") {
      timer = setInterval(() => {
        setChangeEmailCodeExpiry((prev) => (prev > 0 ? prev - 1 : 0));
        setChangeEmailResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showChangeEmailModal, changeEmailStep]);

  useEffect(() => {
    const saved = localStorage.getItem("registeredAccounts");
    if (saved) {
      setAccounts(JSON.parse(saved));
    }
    if (typeof window !== "undefined") {
      const savedRemember = localStorage.getItem("heartistRememberMe");
      const savedEmail = localStorage.getItem("heartistRememberMeEmail");
      if (savedRemember === "true" && savedEmail) {
        setRememberMe(true);
        setLoginIdentifier(savedEmail);
      }
    }
  }, []);
  
  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  
  // Register fields (Member Portal allows member registration only)
  const [regFirstName, setRegFirstName] = useState("");
  const [regMiddleName, setRegMiddleName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regBirthDate, setRegBirthDate] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regContact, setRegContact] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regBadge, setRegBadge] = useState(ROLES[0].id);
  const [selectedAvatar, setSelectedAvatar] = useState(DEFAULT_AVATAR);
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [showRegConfirmPwd, setShowRegConfirmPwd] = useState(false);

  // Check if registration form is incomplete or terms are not accepted
  const isRegisterFormIncomplete = 
    !regFirstName.trim() || 
    !regLastName.trim() || 
    !regBirthDate || 
    !regEmail.trim() || 
    !regPassword || 
    !regConfirmPassword;

  // Password strength validations
  const regPassValidation = validatePasswordStrength(regPassword);
  const forgotPassValidation = validatePasswordStrength(forgotNewPassword);

  // Age eligibility: Prohibit ages 0-5
  const regComputedAge = regBirthDate ? calculateAge(regBirthDate) : 0;
  const isAgeProhibited = regBirthDate ? regComputedAge <= 5 : false;

  const isRegisterDisabled = 
    isRegistering || 
    isRegisterFormIncomplete || 
    isAgeProhibited ||
    !agreeToTerms ||
    !regPassValidation.isValid ||
    regPassword !== regConfirmPassword;

  /**
   * Validates Step 1 registration fields (Name and Birthday / 6+ age policy)
   * before advancing the user to Step 2 (Email, Badge, Password, and Terms).
   */
  const handleContinueRegisterStep = () => {
    setError("");
    if (!regFirstName.trim() || !regLastName.trim() || !regBirthDate) {
      setError("Please fill in your First Name, Last Name, and Birthday to continue.");
      return;
    }
    const nameRegex = /^[A-Za-z\s]+$/;
    if (!nameRegex.test(regFirstName.trim()) || !nameRegex.test(regLastName.trim())) {
      setError("First Name and Last Name must only contain letters.");
      return;
    }
    if (regMiddleName.trim() && !nameRegex.test(regMiddleName.trim())) {
      setError("Middle Name must only contain letters.");
      return;
    }
    if (calculateAge(regBirthDate) <= 5) {
      setError("Registration is restricted to participants aged 6 and above. Children aged 0–5 are not eligible.");
      return;
    }
    setRegisterStep(2);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("Image file size should be less than 5MB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_SIZE = 300;
          let w = img.width;
          let h = img.height;
          if (w > MAX_SIZE || h > MAX_SIZE) {
            const ratio = Math.min(MAX_SIZE / w, MAX_SIZE / h);
            w = w * ratio;
            h = h * ratio;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            setSelectedAvatar(canvas.toDataURL("image/jpeg", 0.85));
          } else {
            setSelectedAvatar(reader.result as string);
          }
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("blocked") === "true") {
        setError("Your account has been blocked from posting on the Canvas due to repeated violations.");
        // Clear the blocked query parameter from the browser URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (params.get("admin_portal") === "true") {
        setError("Administrator accounts cannot sign in on the Member Portal. Please use the dedicated Admin Portal.");
        // Clear the admin_portal redirect query parameter from the browser URL
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, []);

  /**
   * Starts the Google OAuth sign-in flow via Supabase Auth and returns
   * to the current origin's /login page for admin-isolation and profile checks.
   */
  const handleGoogleSignIn = async () => {
    if (isGoogleLoading || isLoggingIn) return;
    setError("");
    setMessage("");
    setIsGoogleLoading(true);
    try {
      if (typeof window !== "undefined") {
        sessionStorage.setItem("heartistOAuthPending", "true");
      }
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/login`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (oauthError) {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("heartistOAuthPending");
        }
        throw oauthError;
      }
    } catch (err: any) {
      setError(err?.message || "Unable to connect to Google Sign-In. Please try again.");
      setIsGoogleLoading(false);
    }
  };

  /**
   * Handles returning from Google OAuth callback: enforces admin portal isolation,
   * signs returning members straight in, or opens the 1-step Complete Profile form
   * for first-time Google members (to collect Birthday 6+ check, Badge, and Terms).
   */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash || "";
    const params = new URLSearchParams(window.location.search);
    const hasOAuthCallback =
      sessionStorage.getItem("heartistOAuthPending") === "true" ||
      hash.includes("access_token=") ||
      params.has("code");

    if (!hasOAuthCallback) return;

    let handled = false;

    const finalizeOAuthUser = async (user: any) => {
      if (handled || !user) return;
      handled = true;
      sessionStorage.removeItem("heartistOAuthPending");
      setIsGoogleLoading(true);
      setError("");

      try {
        // 1. Enforce strict Admin Portal isolation for OAuth logins too
        const adminEmails = await loadNormalizedAdminEmails();
        const emailLower = (user.email || "").trim().toLowerCase();
        if (emailLower && adminEmails.includes(emailLower)) {
          await rejectAdminOnMemberPortal();
          setIsGoogleLoading(false);
          return;
        }

        // Clean sensitive OAuth tokens/codes out of the browser URL
        if (window.location.hash || window.location.search) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }

        // 2. Inspect existing member profile
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (existingProfile && isAdminProfileRecord(existingProfile)) {
          await rejectAdminOnMemberPortal();
          setIsGoogleLoading(false);
          return;
        }

        // 3. Returning member with completed profile enters portal immediately
        if (existingProfile && existingProfile.first_name && existingProfile.last_name && existingProfile.birth_date) {
          await processPostLogin(user);
          return;
        }

        // 4. First-time Google user: prefill Google name/email/avatar and ask for Birthday, Badge & Terms
        const meta = user.user_metadata || {};
        const fullNameRaw = String(meta.full_name || meta.name || "").trim();
        const nameParts = fullNameRaw.split(/\s+/).filter(Boolean);
        const inferredFirst = String(meta.given_name || nameParts[0] || "").replace(/[^A-Za-z\s]/g, "").trim();
        const inferredLast = String(
          meta.family_name || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "")
        )
          .replace(/[^A-Za-z\s]/g, "")
          .trim();

        setOauthPendingUser(user);
        setRegFirstName(formatCapitalizedName(existingProfile?.first_name || inferredFirst));
        setRegMiddleName(formatCapitalizedName(existingProfile?.middle_name || ""));
        setRegLastName(formatCapitalizedName(existingProfile?.last_name || inferredLast));
        setRegEmail(user.email || "");
        setRegBirthDate(existingProfile?.birth_date || "");
        setRegContact(existingProfile?.contact_number || "");
        setRegBadge(existingProfile?.badge || ROLES[0].id);
        setSelectedAvatar(existingProfile?.avatar_url || meta.avatar_url || meta.picture || DEFAULT_AVATAR);
        setAgreeToTerms(false);
        setActiveTab("complete_profile");
        setMessage("Google account connected! Please complete your member profile below.");
      } catch (err: any) {
        setError(err?.message || "Failed to finish Google Sign-In. Please try again.");
      } finally {
        setIsGoogleLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        finalizeOAuthUser(data.session.user);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user) {
        finalizeOAuthUser(session.user);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  /**
   * Saves the completed member profile for a first-time Google Sign-In user
   * after enforcing name format, ages 6+ eligibility, and Code of Honor acceptance.
   */
  const handleCompleteOAuthProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCompletingOAuth || !oauthPendingUser) return;
    setError("");
    setMessage("");

    if (!regFirstName.trim() || !regLastName.trim() || !regBirthDate) {
      setError("Please fill in your First Name, Last Name, and Birthday.");
      return;
    }

    const nameRegex = /^[A-Za-z\s]+$/;
    if (!nameRegex.test(regFirstName.trim()) || !nameRegex.test(regLastName.trim())) {
      setError("First Name and Last Name must only contain letters.");
      return;
    }

    if (regMiddleName.trim() && !nameRegex.test(regMiddleName.trim())) {
      setError("Middle Name must only contain letters.");
      return;
    }

    const computedAge = calculateAge(regBirthDate);
    if (computedAge <= 5) {
      setError("Registration is restricted to participants aged 6 and above. Children aged 0–5 are not eligible.");
      return;
    }

    if (!agreeToTerms) {
      setError("Please agree to the Terms of Service & Heartist Community Guidelines to continue.");
      return;
    }

    setIsCompletingOAuth(true);
    try {
      const safeBadge = regBadge && regBadge.toLowerCase() !== "admin" ? regBadge : "first-timer";
      const profilePayload = {
        id: oauthPendingUser.id,
        first_name: formatCapitalizedName(regFirstName.trim()),
        middle_name: regMiddleName.trim() ? formatCapitalizedName(regMiddleName.trim()) : "",
        last_name: formatCapitalizedName(regLastName.trim()),
        email: (oauthPendingUser.email || regEmail).trim(),
        age: String(computedAge),
        birth_date: regBirthDate,
        contact_number: regContact.trim(),
        badge: safeBadge,
        avatar_url: selectedAvatar || DEFAULT_AVATAR,
      };

      const { error: upsertError } = await supabase
        .from("profiles")
        .upsert(profilePayload, { onConflict: "id" });

      if (upsertError) throw upsertError;

      // Record default member badge in system_settings
      try {
        const { data: currSetting } = await supabase
          .from("system_settings")
          .select("value")
          .eq("id", "user_default_badges")
          .maybeSingle();
        const currMap = currSetting?.value && typeof currSetting.value === "object" ? currSetting.value : {};
        currMap[oauthPendingUser.id] = safeBadge;
        await supabase.from("system_settings").upsert({
          id: "user_default_badges",
          value: currMap,
          updated_at: new Date().toISOString(),
        });
      } catch (e) {}

      await processPostLogin(oauthPendingUser);
    } catch (err: any) {
      setError(err?.message || "Failed to save your profile. Please try again.");
    } finally {
      setIsCompletingOAuth(false);
    }
  };

  /**
   * Loads and normalizes the authoritative administrator email allowlist
   * so admin credentials are rejected on the public Member Portal.
   */
  const loadNormalizedAdminEmails = async (): Promise<string[]> => {
    let adminEmails = await fetchSystemSetting("admin_emails");
    if (typeof adminEmails === "string") {
      try {
        adminEmails = JSON.parse(adminEmails);
      } catch (e) {
        adminEmails = [];
      }
    }
    const normalized = Array.isArray(adminEmails)
      ? adminEmails
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean)
      : [];
    if (!normalized.includes("heartistrichford@gmail.com")) {
      normalized.push("heartistrichford@gmail.com");
    }
    return normalized;
  };

  /**
   * Checks whether a profile row carries an administrator badge or role.
   */
  const isAdminProfileRecord = (profile: { badge?: string | null; role?: string | null } | null | undefined): boolean => {
    if (!profile) return false;
    const badge = (profile.badge || "").trim().toLowerCase();
    const role = (profile.role || "").trim().toLowerCase();
    return badge === "admin" || role === "admin" || role === "superadmin";
  };

  /**
   * Clears any member session keys and signs out Supabase Auth when an admin
   * account attempts to authenticate through the public Member Portal.
   */
  const rejectAdminOnMemberPortal = async () => {
    localStorage.removeItem("isHeartistLoggedIn");
    localStorage.removeItem("isAdminLoggedIn");
    localStorage.removeItem("activeUser");
    localStorage.removeItem("heartistRememberMe");
    localStorage.removeItem("heartistRememberMeEmail");
    await supabase.auth.signOut();
    setError("Administrator accounts cannot sign in on the Member Portal. Please use the dedicated Admin Portal.");
  };

  const createProfileIfNotExists = async (user: any) => {
    // Check if member profile exists
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profileData) {
      const meta = user.user_metadata || {};
      const safeBadge =
        typeof meta.badge === "string" && meta.badge.trim().toLowerCase() !== "admin"
          ? meta.badge
          : "first-timer";
      const newProfile = {
        id: user.id,
        first_name: meta.first_name || "",
        last_name: meta.last_name || "",
        email: user.email || "",
        age: meta.age || (meta.birth_date ? String(calculateAge(meta.birth_date)) : ""),
        birth_date: meta.birth_date || null,
        contact_number: meta.contact_number || "",
        badge: safeBadge,
        avatar_url: meta.avatar_url || DEFAULT_AVATAR
      };

      const { data: insertedProfile, error: insertError } = await supabase
        .from("profiles")
        .insert(newProfile)
        .select()
        .single();

      if (insertError) {
        console.error("Error creating initial profile:", insertError);
      }

      try {
        const { data: currSetting } = await supabase
          .from("system_settings")
          .select("value")
          .eq("id", "user_default_badges")
          .maybeSingle();
        const currMap = (currSetting?.value && typeof currSetting.value === "object") ? currSetting.value : {};
        currMap[user.id] = safeBadge;
        await supabase.from("system_settings").upsert({
          id: "user_default_badges",
          value: currMap,
          updated_at: new Date().toISOString()
        });
      } catch (e) {}

      return insertedProfile;
    }
    return profileData;
  };

  const processPostLogin = async (user: any) => {
    const adminEmails = await loadNormalizedAdminEmails();
    const userEmailLower = (user?.email || "").trim().toLowerCase();
    const isAdminEmail = Boolean(userEmailLower && adminEmails.includes(userEmailLower));
    const hasAdminMetadata =
      (user?.user_metadata?.badge || "").toString().trim().toLowerCase() === "admin" ||
      (user?.app_metadata?.role || "").toString().trim().toLowerCase() === "admin";

    // Block administrator accounts immediately before loading or creating member state
    if (isAdminEmail || hasAdminMetadata) {
      await rejectAdminOnMemberPortal();
      return;
    }

    // Ensure member profile exists in database
    await createProfileIfNotExists(user);

    // Fetch full profile
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profileData) {
      setError("Unable to load profile. Please try logging in again.");
      return;
    }

    // Defense-in-depth: also block any profile carrying an Admin badge or role
    if (isAdminProfileRecord(profileData)) {
      await rejectAdminOnMemberPortal();
      return;
    }

    if (profileData.is_banned) {
      if (profileData.banned_until) {
        const bannedUntilTime = new Date(profileData.banned_until).getTime();
        if (Date.now() < bannedUntilTime) {
          window.location.href = "/banned";
          return;
        } else {
          // Ban expired, clean it up
          await supabase.from("profiles").update({ is_banned: false, banned_until: null, ban_reason: null }).eq("id", user.id);
          profileData.is_banned = false;
        }
      } else {
        // Permanent block
        setError("Your account has been blocked from posting on the Canvas due to repeated violations.");
        await supabase.auth.signOut();
        return;
      }
    }

    // Also check local storage blocks just in case
    const localBlocks = JSON.parse(localStorage.getItem("communityBlockedUsers") || "[]");
    if ((profileData.id && localBlocks.includes(profileData.id)) || (profileData.first_name && localBlocks.includes(profileData.first_name))) {
      setError("Your account has been blocked from posting on the Canvas due to repeated violations.");
      await supabase.auth.signOut();
      return;
    }

    // Keep localStorage activeUser for now as a cache to ease migration of other components
    const userObj = {
      id: profileData.id,
      avatar: profileData.avatar_url,
      firstName: formatCapitalizedName(profileData.first_name),
      middleName: formatCapitalizedName(profileData.middle_name || user.user_metadata?.middle_name || ""),
      lastName: formatCapitalizedName(profileData.last_name),
      age: profileData.age,
      birthDate: profileData.birth_date,
      email: profileData.email,
      contact: profileData.contact_number,
      badge: profileData.badge,
      team: profileData.team || "none"
    };
    // Member Portal strictly prevents client-side admin privilege escalation.
    // Administrators manage ministry modules on the dedicated Admin Portal website.
    localStorage.removeItem("isAdminLoggedIn");
    localStorage.setItem("isHeartistLoggedIn", "true");
    localStorage.setItem("activeUser", JSON.stringify(userObj));

    window.location.href = "/";
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setError("");
    
    try {
      const adminEmails = await loadNormalizedAdminEmails();
      let emailToUse = loginIdentifier.trim();
      
      // Reject administrator email logins upfront before issuing any Supabase Auth request
      if (emailToUse.includes("@") && adminEmails.includes(emailToUse.toLowerCase())) {
        setError("Administrator accounts cannot sign in on the Member Portal. Please use the dedicated Admin Portal.");
        return;
      }

      // If it doesn't look like an email, assume it's a first name / username
      if (!emailToUse.includes("@")) {
        // Validation: Username / First Name must start with a Capital letter (Big Letter).
        // Reject if user entered small letter.
        const words = emailToUse.split(/\s+/).filter(Boolean);
        const hasSmallStart = words.some(w => /^[a-zñ]/.test(w));
        
        if (hasSmallStart) {
          setError("Username / First Name must start with a Capital letter (Big Letter, halimbawa: 'Richford'). Hindi tinatanggap ang small letters.");
          return;
        }

        const inputName = emailToUse;
        const candidateEmails: string[] = [];
        let matchedAdminProfile = false;

        const collectCandidates = (rows: Array<{ email?: string | null; badge?: string | null }> | null) => {
          if (!rows) return;
          for (const m of rows) {
            const candidateEmail = (m.email || "").trim();
            if (!candidateEmail) continue;
            const isRowAdmin =
              adminEmails.includes(candidateEmail.toLowerCase()) ||
              isAdminProfileRecord(m);
            if (isRowAdmin) {
              matchedAdminProfile = true;
              continue;
            }
            if (!candidateEmails.includes(candidateEmail)) {
              candidateEmails.push(candidateEmail);
            }
          }
        };

        // 1. Exact match on first_name (e.g. "John Richford" or "John")
        const { data: exactMatches } = await supabase
          .from("profiles")
          .select("email, first_name, badge")
          .ilike("first_name", inputName);
        collectCandidates(exactMatches);

        // 2. Prefix match if user typed single word (e.g. "John" while registered as "John Richford")
        if (!inputName.includes(" ")) {
          const { data: prefixMatches } = await supabase
            .from("profiles")
            .select("email, first_name, badge")
            .ilike("first_name", `${inputName} %`);
          collectCandidates(prefixMatches);
        }

        // 3. Fallback: Check if user typed full name (e.g. "John Richford Lozano")
        const nameParts = inputName.split(/\s+/);
        if (nameParts.length >= 2) {
          const possibleFirst = nameParts.slice(0, -1).join(" ");
          const possibleLast = nameParts[nameParts.length - 1];
          const { data: fullProfiles } = await supabase
            .from("profiles")
            .select("email, first_name, last_name, badge")
            .ilike("first_name", possibleFirst)
            .ilike("last_name", possibleLast);
          collectCandidates(fullProfiles);
        }

        if (candidateEmails.length === 0) {
          if (matchedAdminProfile) {
            setError("Administrator accounts cannot sign in on the Member Portal. Please use the dedicated Admin Portal.");
          } else {
            setError("User not found with that First Name or Name.");
          }
          return;
        }

        // Authenticate member candidate profiles in parallel using ephemeral client
        const authResults = await Promise.all(
          candidateEmails.map(async (candEmail) => {
            try {
              const ephem = createEphemeralClient();
              const { data: testAuth, error: testAuthError } = await ephem.auth.signInWithPassword({
                email: candEmail,
                password: loginPassword,
              });
              if (testAuth?.user && !testAuthError) {
                return candEmail;
              }
            } catch (e) {}
            return null;
          })
        );

        const matchedEmails = authResults.filter((e): e is string => Boolean(e));

        if (matchedEmails.length === 0) {
          setError("Account not found or incorrect password.");
          return;
        }

        if (matchedEmails.length > 1) {
          setError("Multiple accounts detected with this name and password. Please log in using your registered email address.");
          return;
        }

        emailToUse = matchedEmails[0];
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password: loginPassword,
      });

      if (authError) throw authError;

      if (data.user) {
        if (rememberMe) {
          localStorage.setItem("heartistRememberMe", "true");
          localStorage.setItem("heartistRememberMeEmail", loginIdentifier.trim());
        } else {
          localStorage.removeItem("heartistRememberMe");
          localStorage.removeItem("heartistRememberMeEmail");
        }
        await processPostLogin(data.user);
      }
    } catch (err: any) {
      setError(err.message || "Account not found or incorrect password.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRegistering) return;
    setError("");
    
    if (!regFirstName.trim() || !regLastName.trim() || !regBirthDate || !regEmail.trim() || !regPassword || !regConfirmPassword) {
      setError("Please fill in all required fields.");
      return;
    }

    const computedAge = calculateAge(regBirthDate);
    if (computedAge <= 5) {
      setError("Registration is restricted to participants aged 6 and above. Children aged 0–5 are not eligible.");
      return;
    }

    const nameRegex = /^[A-Za-z\s]+$/;
    if (!nameRegex.test(regFirstName.trim()) || !nameRegex.test(regLastName.trim())) {
      setError("First Name and Last Name must only contain letters.");
      return;
    }

    if (regMiddleName.trim() && !nameRegex.test(regMiddleName.trim())) {
      setError("Middle Name must only contain letters.");
      return;
    }

    const regPassCheck = validatePasswordStrength(regPassword);
    if (!regPassCheck.isValid) {
      setError(regPassCheck.errorMessage);
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match. Please verify your password.");
      return;
    }

    if (!agreeToTerms) {
      setError("Please agree to the Terms of Service & Community Guidelines to continue.");
      return;
    }

    setIsRegistering(true);
    try {
      const adminEmails = await loadNormalizedAdminEmails();
      
      if (adminEmails.includes(regEmail.trim().toLowerCase())) {
        setError("This email is reserved for administrators. Please use the dedicated Admin Portal.");
        return;
      }

      // Check if email already exists
      const { data: existingUser } = await supabase
        .from("profiles")
        .select("email")
        .eq("email", regEmail.trim())
        .maybeSingle();

      if (existingUser) {
        setError("This email is already registered. Please use a different email or log in.");
        return;
      }

      // First Come, First Served policy for duplicate First Names:
      // Verify if any existing user with the same First Name already uses this exact password.
      const formattedRegFirst = formatCapitalizedName(regFirstName.trim());
      const candidateCheckEmails: string[] = [];

      // 1. Exact match on first_name
      const { data: nameMatches } = await supabase
        .from("profiles")
        .select("email, first_name")
        .ilike("first_name", formattedRegFirst);

      if (nameMatches) {
        for (const m of nameMatches) {
          if (m.email && m.email.toLowerCase() !== regEmail.trim().toLowerCase() && !candidateCheckEmails.includes(m.email)) {
            candidateCheckEmails.push(m.email);
          }
        }
      }

      // 2. Prefix match if single-word first name (e.g. registering "John" while "John Richford" exists)
      if (!formattedRegFirst.includes(" ")) {
        const { data: prefixMatches } = await supabase
          .from("profiles")
          .select("email, first_name")
          .ilike("first_name", `${formattedRegFirst} %`);

        if (prefixMatches) {
          for (const m of prefixMatches) {
            if (m.email && m.email.toLowerCase() !== regEmail.trim().toLowerCase() && !candidateCheckEmails.includes(m.email)) {
              candidateCheckEmails.push(m.email);
            }
          }
        }
      } else {
        // Multi-word first name (e.g. registering "John Richford" while "John" exists)
        const firstWord = formattedRegFirst.split(/\s+/)[0];
        const { data: firstWordMatches } = await supabase
          .from("profiles")
          .select("email, first_name")
          .ilike("first_name", firstWord);

        if (firstWordMatches) {
          for (const m of firstWordMatches) {
            if (m.email && m.email.toLowerCase() !== regEmail.trim().toLowerCase() && !candidateCheckEmails.includes(m.email)) {
              candidateCheckEmails.push(m.email);
            }
          }
        }
      }

      if (candidateCheckEmails.length > 0) {
        const conflictResults = await Promise.all(
          candidateCheckEmails.map(async (candEmail) => {
            try {
              const ephem = createEphemeralClient();
              const { data: testAuth, error: testAuthError } = await ephem.auth.signInWithPassword({
                email: candEmail,
                password: regPassword,
              });
              return Boolean(testAuth?.user && !testAuthError);
            } catch (e) {
              return false;
            }
          })
        );

        if (conflictResults.some(Boolean)) {
          setError("Your password is invalid. Please change your password.");
          return;
        }
      }

      const computedAge = calculateAge(regBirthDate);

      // 1. Create user in auth and store custom data in meta_data
      const { error: authError } = await supabase.auth.signUp({
        email: regEmail.trim(),
        password: regPassword,
        options: {
          data: {
            first_name: formatCapitalizedName(regFirstName.trim()),
            middle_name: formatCapitalizedName(regMiddleName.trim()),
            last_name: formatCapitalizedName(regLastName.trim()),
            birth_date: regBirthDate,
            age: computedAge > 0 ? String(computedAge) : "",
            contact_number: regContact.trim(),
            badge: regBadge,
            avatar_url: selectedAvatar
          }
        }
      });

      if (authError) throw authError;

      setActiveTab("verify");
      setCodeExpiry(120);
      setResendCooldown(60);
      setVerificationCode("");
      setMessage("Success! A 6-digit verification code has been sent to your email. Please enter it below.");

    } catch (err: any) {
      const msg = err.message || "Failed to register.";
      if (/rate limit|rate exceeded|too many requests/i.test(msg)) {
        setError("Email rate limit reached. Please wait a few minutes before trying to register again.");
      } else {
        setError(msg);
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;
    if (codeExpiry === 0) {
      setError("The verification code has expired. Please check the resend box below to get a new code.");
      return;
    }
    if (!verificationCode || verificationCode.length !== 6) {
      setError("Please enter a valid 6-digit code.");
      return;
    }
    
    setIsVerifying(true);
    setError("");
    setMessage("");
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: regEmail.trim(),
        token: verificationCode,
        type: 'signup'
      });

      if (verifyError) throw verifyError;

      if (data.user) {
        // Ensure member profile is recorded in PostgreSQL profiles table (zero admin elevation here)
        await createProfileIfNotExists(data.user);
      }

      // Explicitly sign out so user is not automatically logged in
      await supabase.auth.signOut();
      localStorage.removeItem("isHeartistLoggedIn");
      localStorage.removeItem("activeUser");
      localStorage.removeItem("isAdminLoggedIn");

      // Pre-fill email in Login tab for a seamless experience
      const verifiedEmail = regEmail.trim();
      setLoginIdentifier(verifiedEmail);
      setLoginPassword("");
      setVerificationCode("");
      setCodeExpiry(0);
      setResendCooldown(0);

      // Open the Successfully Registered pop-up modal
      setShowSuccessModal(true);
      setError("");
      setMessage("");
    } catch(err: any) {
      setError(err.message || "Invalid or expired code.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setError("");
    setMessage("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: regEmail.trim(),
      });
      if (resendError) throw resendError;
      setMessage("A new 6-digit verification code has been sent to your email.");
      setCodeExpiry(120);
      setResendCooldown(60);
      setVerificationCode("");
    } catch (err: any) {
      const msg = err.message || "Failed to resend code. Please try again.";
      if (/rate limit|rate exceeded|too many requests/i.test(msg)) {
        setError("Email rate limit reached. Please wait a few minutes before requesting another code.");
      } else {
        setError(msg);
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleRequestResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isForgotLoading) return;
    setForgotError("");
    setForgotMessage("");

    const email = forgotEmail.trim();
    if (!email || !email.includes("@")) {
      setForgotError("Please enter a valid email address.");
      return;
    }

    const adminEmails = await loadNormalizedAdminEmails();
    if (adminEmails.includes(email.toLowerCase())) {
      setForgotError("Administrator accounts cannot reset passwords on the Member Portal. Please use the dedicated Admin Portal.");
      return;
    }

    setIsForgotLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
      if (resetError) throw resetError;

      setForgotStep("verify");
      setForgotCodeExpiry(120);
      setForgotResendCooldown(60);
      setForgotCode("");
      setForgotMessage("A 6-digit password reset OTP code has been sent to your email. Please enter it below.");
    } catch (err: any) {
      setForgotError(err.message || "Failed to send reset code. Please verify the email and try again.");
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleResendForgotOtp = async () => {
    if (forgotResendCooldown > 0 || isForgotResending) return;
    setIsForgotResending(true);
    setForgotError("");
    setForgotMessage("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim());
      if (resetError) throw resetError;
      setForgotMessage("A new 6-digit OTP code has been sent to your email.");
      setForgotCodeExpiry(120);
      setForgotResendCooldown(60);
      setForgotCode("");
    } catch (err: any) {
      const msg = err.message || "Failed to resend code. Please try again.";
      if (/rate limit|rate exceeded|too many requests/i.test(msg)) {
        setForgotError("Email rate limit reached. Please wait a few minutes before requesting another code.");
      } else {
        setForgotError(msg);
      }
    } finally {
      setIsForgotResending(false);
    }
  };

  const handleVerifyAndSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isForgotLoading) return;
    if (forgotCodeExpiry === 0) {
      setForgotError("The OTP code has expired. Please request a new code.");
      return;
    }

    const code = forgotCode.trim();
    if (!code || code.length !== 6) {
      setForgotError("Please enter the 6-digit OTP code.");
      return;
    }

    const forgotPassCheck = validatePasswordStrength(forgotNewPassword);
    if (!forgotPassCheck.isValid) {
      setForgotError(forgotPassCheck.errorMessage);
      return;
    }

    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError("Passwords do not match.");
      return;
    }

    setIsForgotLoading(true);
    setForgotError("");
    try {
      // 1. Verify OTP token for recovery
      const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
        email: forgotEmail.trim(),
        token: code,
        type: "recovery"
      });

      if (verifyError) throw verifyError;

      // Check conflict for new password against other users with the same First Name
      if (verifyData?.user) {
        const { data: myProfile } = await supabase
          .from("profiles")
          .select("first_name")
          .eq("id", verifyData.user.id)
          .maybeSingle();

        const myFirstName = myProfile?.first_name || verifyData.user.user_metadata?.first_name;
        if (myFirstName) {
          const formattedMyFirst = formatCapitalizedName(myFirstName.trim());
          const { data: conflictProfiles } = await supabase
            .from("profiles")
            .select("email")
            .ilike("first_name", formattedMyFirst);

          const candidateResetEmails = (conflictProfiles || [])
            .map((p) => p.email)
            .filter((e) => e && e.toLowerCase() !== forgotEmail.trim().toLowerCase());

          if (candidateResetEmails.length > 0) {
            const conflictResults = await Promise.all(
              candidateResetEmails.map(async (candEmail) => {
                try {
                  const ephem = createEphemeralClient();
                  const { data: testAuth, error: testAuthError } = await ephem.auth.signInWithPassword({
                    email: candEmail,
                    password: forgotNewPassword,
                  });
                  return Boolean(testAuth?.user && !testAuthError);
                } catch (e) {
                  return false;
                }
              })
            );

            if (conflictResults.some(Boolean)) {
              setForgotError("Your password is invalid. Please change your password.");
              return;
            }
          }
        }
      }

      // 2. Update to new password
      const { error: updateError } = await supabase.auth.updateUser({
        password: forgotNewPassword
      });

      if (updateError) throw updateError;

      // 3. Clean up session and close modal
      await supabase.auth.signOut();
      localStorage.removeItem("isHeartistLoggedIn");
      localStorage.removeItem("activeUser");
      localStorage.removeItem("isAdminLoggedIn");

      setShowForgotPwdModal(false);
      setForgotStep("request");
      setLoginIdentifier(forgotEmail.trim());
      setLoginPassword("");
      setMessage("Password successfully reset with OTP! Please log in with your new password.");
      setError("");
    } catch (err: any) {
      setForgotError(err.message || "Invalid or expired OTP code. Please try requesting a new one.");
    } finally {
      setIsForgotLoading(false);
    }
  };

  // Step 1: Verify current registered credentials with delay and strict First Name prohibition
  const handleVerifyCurrentCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isChangeEmailLoading) return;
    setChangeEmailError("");
    setChangeEmailMessage("");

    const currentEmail = changeCurrentEmail.trim();
    const currentPwd = changeCurrentPassword;

    if (!currentEmail || !currentPwd) {
      setChangeEmailError("Please enter your current registered email and password.");
      return;
    }

    // Strict validation: prohibit First Name. Must be a valid email format.
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!currentEmail.includes("@") || !currentEmail.includes(".") || currentEmail.includes(" ") || !emailRegex.test(currentEmail)) {
      setChangeEmailError("First Name is prohibited. Please enter your valid registered email address.");
      return;
    }

    const adminEmails = await loadNormalizedAdminEmails();
    if (adminEmails.includes(currentEmail.toLowerCase())) {
      setChangeEmailError("Administrator accounts cannot be modified on the Member Portal. Please use the dedicated Admin Portal.");
      return;
    }

    setIsChangeEmailLoading(true);
    try {
      // Intentional delay before transition for natural security check feedback
      await new Promise((resolve) => setTimeout(resolve, 800));

      // Authenticate with current email & password
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: currentEmail,
        password: currentPwd
      });

      if (authError || !authData.user) {
        setChangeEmailError("Incorrect email or password. Please verify your credentials.");
        return;
      }

      // On successful verification, advance to Step 2 (enter new email)
      setChangeEmailStep("new_email");
      setChangeEmailMessage("Account credentials verified. Please enter your new email address.");
    } catch (err: any) {
      setChangeEmailError(err.message || "Failed to verify credentials. Please try again.");
    } finally {
      setIsChangeEmailLoading(false);
    }
  };

  // Step 2: Send OTP to New Email Address
  const handleSendOtpToNewEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isChangeEmailLoading) return;
    setChangeEmailError("");
    setChangeEmailMessage("");

    const currentEmail = changeCurrentEmail.trim().toLowerCase();
    const newEmail = changeNewEmail.trim().toLowerCase();

    if (!newEmail) {
      setChangeEmailError("Please enter your new email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      setChangeEmailError("Please enter a valid new email address.");
      return;
    }

    if (currentEmail === newEmail) {
      setChangeEmailError("The new email address cannot be the same as your current email.");
      return;
    }

    setIsChangeEmailLoading(true);
    try {
      // Check if new email is already registered to another account
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", newEmail)
        .maybeSingle();

      if (existingProfile) {
        setChangeEmailError("This new email address is already registered to another account.");
        return;
      }

      // Trigger Supabase Auth to send OTP code to the new email
      const { error: updateAuthError } = await supabase.auth.updateUser({
        email: newEmail
      });

      if (updateAuthError) throw updateAuthError;

      setChangeEmailStep("verify");
      setChangeEmailCodeExpiry(120);
      setChangeEmailResendCooldown(60);
      setChangeEmailCode("");
      setChangeEmailMessage(`A 6-digit OTP verification code has been sent to ${newEmail}. Please enter it below to confirm.`);
    } catch (err: any) {
      const msg = err.message || "Failed to send OTP to new email. Please try again.";
      if (/rate limit|rate exceeded|too many requests/i.test(msg)) {
        setChangeEmailError("Email rate limit reached. Please wait a few minutes before requesting another code.");
      } else {
        setChangeEmailError(msg);
      }
    } finally {
      setIsChangeEmailLoading(false);
    }
  };

  const handleResendChangeEmailOtp = async () => {
    if (changeEmailResendCooldown > 0 || isChangeEmailResending) return;
    setIsChangeEmailResending(true);
    setChangeEmailError("");
    setChangeEmailMessage("");
    try {
      const { error: resendError } = await supabase.auth.updateUser({
        email: changeNewEmail.trim()
      });
      if (resendError) throw resendError;
      setChangeEmailMessage(`A new 6-digit OTP code has been sent to ${changeNewEmail.trim()}.`);
      setChangeEmailCodeExpiry(120);
      setChangeEmailResendCooldown(60);
      setChangeEmailCode("");
    } catch (err: any) {
      const msg = err.message || "Failed to resend code. Please try again.";
      if (/rate limit|rate exceeded|too many requests/i.test(msg)) {
        setChangeEmailError("Email rate limit reached. Please wait a few minutes before requesting another code.");
      } else {
        setChangeEmailError(msg);
      }
    } finally {
      setIsChangeEmailResending(false);
    }
  };

  const handleVerifyAndConfirmEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isChangeEmailLoading) return;
    if (changeEmailCodeExpiry === 0) {
      setChangeEmailError("The OTP code has expired. Please request a new code.");
      return;
    }

    const code = changeEmailCode.trim();
    if (!code || code.length !== 6) {
      setChangeEmailError("Please enter the 6-digit OTP code.");
      return;
    }

    setIsChangeEmailLoading(true);
    setChangeEmailError("");
    try {
      const newEmail = changeNewEmail.trim();

      // 1. Verify OTP with Supabase Auth for email_change
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: newEmail,
        token: code,
        type: "email_change"
      });

      if (verifyError) throw verifyError;

      // 2. Update email in PostgreSQL profiles table
      if (data.user) {
        await supabase
          .from("profiles")
          .update({ email: newEmail })
          .eq("id", data.user.id);
      }

      // 3. Sign out cleanly
      await supabase.auth.signOut();
      localStorage.removeItem("isHeartistLoggedIn");
      localStorage.removeItem("activeUser");
      localStorage.removeItem("isAdminLoggedIn");

      setShowChangeEmailModal(false);
      setChangeEmailStep("auth");
      setLoginIdentifier(newEmail);
      setLoginPassword("");
      setMessage("Email address successfully verified & updated with OTP! Please log in with your new email.");
      setError("");
    } catch (err: any) {
      setChangeEmailError(err.message || "Invalid or expired OTP code. Please check the code and try again.");
    } finally {
      setIsChangeEmailLoading(false);
    }
  };

  return (
    <main className="auth-page-shell">
      {/* Top-Left Back Button returning to the Member Portal Home */}
      <Link href="/" aria-label="Back to Portal Home" className="auth-back-btn">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      </Link>

      {/* Clean Standard Centered Auth Card (v1 Option 1 + Option 6 Profile Photo) */}
      <div className="auth-card">
        {/* Brand Header inside the card so the Heartist logo is never clipped */}
        <div className="auth-brand-header">
          <div className="auth-logo-badge">
            <HeartistLogo width={30} height={30} />
          </div>
          <h1 className="auth-brand-title">Heartist Portal</h1>
          <p className="auth-brand-subtitle">
            {activeTab === "verify"
              ? "Verify your email to complete registration"
              : activeTab === "complete_profile"
                ? "Finish setting up your Heartist member profile"
                : activeTab === "register"
                  ? "Create your youth ministry member account"
                  : "Sign in to your member account"}
          </p>
        </div>

        {/* Segmented Pill Switcher (hidden during Email Verification & Google Profile Completion) */}
        {activeTab !== "verify" && activeTab !== "complete_profile" && (
          <div className="auth-pill-switch" role="tablist" aria-label="Authentication Mode">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "login"}
              data-active={activeTab === "login" ? "true" : undefined}
              onClick={() => {
                setActiveTab("login");
                setRegisterStep(1);
                setError("");
                setMessage("");
              }}
              className="auth-pill-tab"
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "register"}
              data-active={activeTab === "register" ? "true" : undefined}
              onClick={() => {
                setActiveTab("register");
                setRegisterStep(1);
                setError("");
                setMessage("");
              }}
              className="auth-pill-tab"
            >
              Create Account
            </button>
          </div>
        )}

        {/* Inline error and success feedback banners */}
        {error && <p className="auth-alert auth-alert-error">{error}</p>}
        {message && <p className="auth-alert auth-alert-success">{message}</p>}

        {activeTab === "complete_profile" ? (
          /* ================= FIRST-TIME GOOGLE PROFILE COMPLETION ================= */
          <form onSubmit={handleCompleteOAuthProfile} className="auth-form">
            <div className="auth-verified-chip">
              <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ fontSize: "0.72rem", color: "#16a34a", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  Google Account Connected
                </span>
                <span style={{ fontSize: "0.86rem", color: "var(--text-main)", fontWeight: 700, wordBreak: "break-all" }}>
                  {regEmail}
                </span>
              </div>
            </div>

            {/* Compact Profile Photo Picker */}
            <div
              className="auth-photo-card"
              role="button"
              tabIndex={0}
              onClick={() => document.getElementById("oauth-avatar-upload")?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  document.getElementById("oauth-avatar-upload")?.click();
                }
              }}
            >
              <div className="auth-photo-left">
                <div className="auth-photo-avatar">
                  <img src={selectedAvatar || DEFAULT_AVATAR} alt="Profile preview" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="auth-photo-title">Profile Photo</div>
                  <div className="auth-photo-sub">Tap to upload a different photo (optional)</div>
                </div>
              </div>
              {selectedAvatar && selectedAvatar !== DEFAULT_AVATAR && (
                <button
                  type="button"
                  className="auth-photo-reset"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedAvatar(DEFAULT_AVATAR);
                  }}
                >
                  Reset
                </button>
              )}
            </div>
            <input
              type="file"
              id="oauth-avatar-upload"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleAvatarUpload}
            />

            <div className="auth-two-col">
              <div className="auth-field">
                <label htmlFor="oauth-first-name" className="auth-label">First Name</label>
                <input
                  id="oauth-first-name"
                  type="text"
                  placeholder="Richford"
                  value={regFirstName}
                  onChange={(e) => setRegFirstName(formatCapitalizedName(e.target.value))}
                  className="auth-input"
                  style={{ textTransform: "capitalize" }}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="oauth-last-name" className="auth-label">Last Name</label>
                <input
                  id="oauth-last-name"
                  type="text"
                  placeholder="Lozano"
                  value={regLastName}
                  onChange={(e) => setRegLastName(formatCapitalizedName(e.target.value))}
                  className="auth-input"
                  style={{ textTransform: "capitalize" }}
                />
              </div>
            </div>

            <div className="auth-two-col">
              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="oauth-birthday" className="auth-label">Birthday</label>
                  {regBirthDate && (
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, color: isAgeProhibited ? "#ef4444" : "var(--neon-yellow)" }}>
                      {regComputedAge} yrs
                    </span>
                  )}
                </div>
                <input
                  id="oauth-birthday"
                  type="date"
                  value={regBirthDate}
                  onChange={(e) => setRegBirthDate(e.target.value)}
                  className="auth-input"
                  style={{ borderColor: isAgeProhibited ? "#ef4444" : undefined }}
                />
                {isAgeProhibited && (
                  <span style={{ fontSize: "0.72rem", color: "#ef4444", fontFamily: "var(--font-outfit)" }}>
                    Ages 6 and above only.
                  </span>
                )}
              </div>

              <div className="auth-field">
                <label htmlFor="oauth-contact" className="auth-label">
                  Contact <span className="auth-label-optional">(Optional)</span>
                </label>
                <input
                  id="oauth-contact"
                  type="tel"
                  placeholder="09XX XXX XXXX"
                  value={regContact}
                  onChange={(e) => setRegContact(e.target.value.replace(/[^0-9+\-\s]/g, "").slice(0, 16))}
                  className="auth-input"
                />
              </div>
            </div>

            <div className="auth-field">
              <label className="auth-label">Select Badge</label>
              <CustomDropdown
                options={ROLES.map((r) => ({
                  value: r.id,
                  label: r.label,
                  color: r.color,
                  renderLabel: (isSelected: boolean) => (
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <BadgeIcon badge={r.id} size={18} color={r.color} />
                      <span style={{ color: isSelected ? r.color : "var(--text-main)", fontWeight: isSelected ? "700" : "500", fontFamily: "var(--font-outfit)" }}>
                        {r.title}
                      </span>
                    </div>
                  ),
                }))}
                value={regBadge}
                onChange={(val) => setRegBadge(val)}
              />
            </div>

            <div className="auth-terms-box">
              <input
                type="checkbox"
                id="oauth-agree-terms"
                checked={agreeToTerms}
                onChange={(e) => {
                  const isChecked = e.target.checked;
                  setAgreeToTerms(isChecked);
                  if (isChecked) setShowGuidelinesModal(true);
                }}
                style={{ width: "17px", height: "17px", marginTop: "2px", cursor: "pointer", accentColor: "var(--neon-yellow)", flexShrink: 0 }}
              />
              <label htmlFor="oauth-agree-terms" style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontFamily: "var(--font-outfit)", cursor: "pointer", lineHeight: 1.45 }}>
                I agree to the{" "}
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowGuidelinesModal(true);
                  }}
                  style={{ fontSize: "0.8rem", textDecoration: "underline", display: "inline" }}
                >
                  Terms of Service &amp; Heartist Community Guidelines
                </button>
              </label>
            </div>

            <button
              type="submit"
              disabled={isCompletingOAuth || !regFirstName.trim() || !regLastName.trim() || !regBirthDate || isAgeProhibited || !agreeToTerms}
              className="auth-btn-primary"
            >
              {isCompletingOAuth && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
              {isCompletingOAuth ? "Saving Profile..." : "Complete Sign Up & Enter"}
            </button>

            <button
              type="button"
              className="auth-link-btn"
              style={{ color: "var(--text-muted)", fontWeight: 600, textAlign: "center" }}
              onClick={async () => {
                await supabase.auth.signOut();
                setOauthPendingUser(null);
                setActiveTab("login");
                setError("");
                setMessage("");
              }}
            >
              Use a different account
            </button>
          </form>
        ) : activeTab === "verify" ? (
          /* ================= 6-DIGIT EMAIL VERIFICATION VIEW ================= */
          <form onSubmit={handleVerifyOtp} className="auth-form" style={{ alignItems: "center" }}>
            <div style={{ textAlign: "center", width: "100%" }}>
              <p style={{ margin: "0 0 4px", fontSize: "0.84rem", color: "var(--text-muted)", fontFamily: "var(--font-outfit)" }}>
                We sent a 6-digit verification code to
              </p>
              <p style={{ margin: "0 0 10px", fontSize: "0.98rem", fontWeight: 800, color: "var(--text-main)", wordBreak: "break-all", fontFamily: "var(--font-outfit)" }}>
                {regEmail}
              </p>
              <span className="auth-timer-pill" data-expired={codeExpiry === 0 ? "true" : undefined}>
                {codeExpiry > 0
                  ? `Expires in ${Math.floor(codeExpiry / 60).toString().padStart(2, "0")}:${(codeExpiry % 60).toString().padStart(2, "0")}`
                  : "Code Expired"}
              </span>
              <p style={{ margin: "10px 0 0", fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: 1.45, fontFamily: "var(--font-outfit)" }}>
                {codeExpiry > 0
                  ? "Check your inbox (and spam folder), then type or paste the 6-digit code below."
                  : "This code has expired. Tap Resend Code below to receive a fresh 6-digit code."}
              </p>
            </div>

            {/* Familiar 6 individual digit boxes */}
            <div style={{ width: "100%" }}>
              <OtpCodeInput
                value={verificationCode}
                onChange={setVerificationCode}
                disabled={codeExpiry === 0 || isVerifying}
                isExpired={codeExpiry === 0}
                autoFocus
                ariaLabel="Email verification 6-digit code"
              />
            </div>

            {/* Resend Code bar */}
            <div className="auth-resend-bar">
              <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontFamily: "var(--font-outfit)" }}>
                Didn&apos;t receive the code?
              </span>
              <button
                type="button"
                disabled={resendCooldown > 0 || isResending}
                onClick={handleResendOtp}
                className="auth-link-btn"
                style={{
                  opacity: resendCooldown > 0 || isResending ? 0.5 : 1,
                  cursor: resendCooldown > 0 || isResending ? "not-allowed" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {isResending ? (
                  <>
                    <span className="heartist-spinner" style={{ width: "12px", height: "12px", borderWidth: "1.5px" }} />
                    Sending...
                  </>
                ) : resendCooldown > 0 ? (
                  `Resend in ${resendCooldown}s`
                ) : (
                  "Resend Code"
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={isVerifying || verificationCode.length !== 6 || codeExpiry === 0}
              className="auth-btn-primary"
            >
              {isVerifying && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
              {isVerifying
                ? "Verifying Code..."
                : codeExpiry === 0
                  ? "Code Expired — Please Resend"
                  : "Verify & Enter Portal"}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("register");
                setRegisterStep(2);
                setMessage("");
                setError("");
              }}
              className="auth-link-btn"
              style={{ color: "var(--text-muted)", fontWeight: 600 }}
            >
              Wrong email? Go back to edit
            </button>
          </form>
        ) : activeTab === "login" ? (
          /* ================= SIGN IN FORM ================= */
          <form onSubmit={handleLogin} className="auth-form">
            <div className="auth-field">
              <label htmlFor="login-identifier" className="auth-label">
                Email or First Name
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                placeholder="you@email.com or Richford"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                className="auth-input"
              />
            </div>

            <div className="auth-field">
              <div className="auth-label-row">
                <label htmlFor="login-password" className="auth-label">
                  Password
                </label>
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => {
                    setShowForgotPwdModal(true);
                    setForgotError("");
                    setForgotMessage("");
                    setForgotStep("request");
                    setForgotEmail(loginIdentifier.includes("@") ? loginIdentifier : "");
                    setForgotCode("");
                    setForgotNewPassword("");
                    setForgotConfirmPassword("");
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="auth-input-wrap">
                <input
                  id="login-password"
                  type={showLoginPwd ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="auth-input auth-input-pwd"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPwd(!showLoginPwd)}
                  className="auth-eye-btn"
                  aria-label={showLoginPwd ? "Hide password" : "Show password"}
                  title={showLoginPwd ? "Hide password" : "Show password"}
                >
                  <PasswordEye show={showLoginPwd} />
                </button>
              </div>
            </div>

            <div className="auth-remember-row">
              <label className="auth-checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ width: "16px", height: "16px", cursor: "pointer", accentColor: "var(--neon-yellow)" }}
                />
                Remember me
              </label>
            </div>

            <button type="submit" disabled={isLoggingIn} className="auth-btn-primary">
              {isLoggingIn && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
              {isLoggingIn ? "Signing In..." : "Sign In"}
            </button>

            <div className="auth-or-divider">or</div>

            <button
              type="button"
              disabled={isGoogleLoading || isLoggingIn}
              onClick={handleGoogleSignIn}
              className="auth-btn-google"
            >
              {isGoogleLoading ? (
                <span className="heartist-spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }} />
              ) : (
                <GoogleLogo />
              )}
              <span>{isGoogleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
            </button>

            <div className="auth-footer-divider" />

            <p className="auth-footer-note">
              Lost access to your email?{" "}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => {
                  setShowChangeEmailModal(true);
                  setChangeEmailStep("auth");
                  setChangeEmailError("");
                  setChangeEmailMessage("");
                  if (loginIdentifier.includes("@") && loginIdentifier.includes(".")) {
                    setChangeCurrentEmail(loginIdentifier.trim());
                  } else {
                    setChangeCurrentEmail("");
                  }
                  setChangeCurrentPassword("");
                  setChangeNewEmail("");
                  setChangeEmailCode("");
                }}
              >
                Change email address
              </button>
            </p>
          </form>
        ) : (
          /* ================= 2-STEP CREATE ACCOUNT FORM ================= */
          <form onSubmit={handleRegister} className="auth-form">
            {/* Step Progress Indicator */}
            <div>
              <div className="auth-step-meta">
                <span>{registerStep === 1 ? "Step 1 of 2 — Basic Info" : "Step 2 of 2 — Security & Badge"}</span>
                <span style={{ color: "var(--neon-yellow)" }}>{registerStep === 1 ? "50%" : "100%"}</span>
              </div>
              <div className="auth-step-bars" aria-hidden="true">
                <div className="auth-step-bar" data-done="true" />
                <div className="auth-step-bar" data-done={registerStep === 2 ? "true" : undefined} />
              </div>
            </div>

            {registerStep === 1 ? (
              <>
                {/* Compact Horizontal Profile Photo Picker (Hybrid Option 6 style) */}
                <div
                  className="auth-photo-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => document.getElementById("reg-avatar-upload")?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      document.getElementById("reg-avatar-upload")?.click();
                    }
                  }}
                  title="Tap to upload a profile photo"
                >
                  <div className="auth-photo-left">
                    <div className="auth-photo-avatar">
                      {selectedAvatar && selectedAvatar !== DEFAULT_AVATAR ? (
                        <img src={selectedAvatar} alt="Selected profile preview" />
                      ) : (
                        <>
                          <img src={DEFAULT_AVATAR} alt="Default profile avatar" />
                          <span className="auth-photo-plus-badge" aria-hidden="true">+</span>
                        </>
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="auth-photo-title">Profile Photo</div>
                      <div className="auth-photo-sub">
                        {selectedAvatar && selectedAvatar !== DEFAULT_AVATAR
                          ? "Custom photo selected — tap to change"
                          : "Tap to upload (optional)"}
                      </div>
                    </div>
                  </div>
                  {selectedAvatar && selectedAvatar !== DEFAULT_AVATAR && (
                    <button
                      type="button"
                      className="auth-photo-reset"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAvatar(DEFAULT_AVATAR);
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                <input
                  type="file"
                  id="reg-avatar-upload"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={handleAvatarUpload}
                />

                {/* First & Last Name */}
                <div className="auth-two-col">
                  <div className="auth-field">
                    <label htmlFor="reg-first-name" className="auth-label">
                      First Name
                    </label>
                    <input
                      id="reg-first-name"
                      type="text"
                      placeholder="Richford"
                      value={regFirstName}
                      onChange={(e) => setRegFirstName(formatCapitalizedName(e.target.value))}
                      className="auth-input"
                      style={{ textTransform: "capitalize" }}
                    />
                  </div>
                  <div className="auth-field">
                    <label htmlFor="reg-last-name" className="auth-label">
                      Last Name
                    </label>
                    <input
                      id="reg-last-name"
                      type="text"
                      placeholder="Lozano"
                      value={regLastName}
                      onChange={(e) => setRegLastName(formatCapitalizedName(e.target.value))}
                      className="auth-input"
                      style={{ textTransform: "capitalize" }}
                    />
                  </div>
                </div>

                {/* Middle Name */}
                <div className="auth-field">
                  <label htmlFor="reg-middle-name" className="auth-label">
                    Middle Name <span className="auth-label-optional">(Optional)</span>
                  </label>
                  <input
                    id="reg-middle-name"
                    type="text"
                    placeholder="Optional"
                    value={regMiddleName}
                    onChange={(e) => setRegMiddleName(formatCapitalizedName(e.target.value))}
                    className="auth-input"
                    style={{ textTransform: "capitalize" }}
                  />
                </div>

                {/* Birthday & Contact Number */}
                <div className="auth-two-col">
                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="reg-birthday" className="auth-label">
                        Birthday
                      </label>
                      {regBirthDate && (
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            color: isAgeProhibited ? "#ef4444" : "var(--neon-yellow)",
                          }}
                        >
                          {regComputedAge} yrs
                        </span>
                      )}
                    </div>
                    <input
                      id="reg-birthday"
                      type="date"
                      title="Birthday"
                      value={regBirthDate}
                      onChange={(e) => setRegBirthDate(e.target.value)}
                      className="auth-input"
                      style={{
                        borderColor: isAgeProhibited ? "#ef4444" : undefined,
                      }}
                    />
                    {isAgeProhibited && (
                      <span style={{ fontSize: "0.72rem", color: "#ef4444", fontFamily: "var(--font-outfit)" }}>
                        Ages 6 and above only.
                      </span>
                    )}
                  </div>

                  <div className="auth-field">
                    <label htmlFor="reg-contact" className="auth-label">
                      Contact <span className="auth-label-optional">(Optional)</span>
                    </label>
                    <input
                      id="reg-contact"
                      type="tel"
                      placeholder="09XX XXX XXXX"
                      value={regContact}
                      onChange={(e) => setRegContact(e.target.value.replace(/[^0-9+\-\s]/g, "").slice(0, 16))}
                      className="auth-input"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleContinueRegisterStep}
                  className="auth-btn-primary"
                >
                  Continue to Security &amp; Badge
                </button>

                <div className="auth-or-divider">or</div>

                <button
                  type="button"
                  disabled={isGoogleLoading}
                  onClick={handleGoogleSignIn}
                  className="auth-btn-google"
                >
                  {isGoogleLoading ? (
                    <span className="heartist-spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }} />
                  ) : (
                    <GoogleLogo />
                  )}
                  <span>{isGoogleLoading ? "Connecting to Google..." : "Sign up with Google"}</span>
                </button>
              </>
            ) : (
              <>
                {/* Email Address */}
                <div className="auth-field">
                  <label htmlFor="reg-email" className="auth-label">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@gmail.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="auth-input"
                  />
                </div>

                {/* Member Badge Selection */}
                <div className="auth-field">
                  <label className="auth-label">Select Badge</label>
                  <CustomDropdown
                    options={ROLES.map((r) => ({
                      value: r.id,
                      label: r.label,
                      color: r.color,
                      renderLabel: (isSelected: boolean) => (
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <BadgeIcon badge={r.id} size={18} color={r.color} />
                          <span
                            style={{
                              color: isSelected ? r.color : "var(--text-main)",
                              fontWeight: isSelected ? "700" : "500",
                              fontFamily: "var(--font-outfit)",
                              transition: "color 0.2s ease",
                            }}
                          >
                            {r.title}
                          </span>
                        </div>
                      ),
                    }))}
                    value={regBadge}
                    onChange={(val) => setRegBadge(val)}
                  />
                  <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: "2px 0 0 2px", lineHeight: 1.35 }}>
                    {regBadge === "first-timer" && "For those joining our camps or events for the very first time."}
                    {regBadge === "camp-veteran" && "For seasoned campers who have attended past Fusion Camps."}
                    {regBadge === "supporter" && "For parents, sponsors, or friends actively supporting the youth."}
                  </p>
                </div>

                {/* Create Password */}
                <div className="auth-field">
                  <label htmlFor="reg-password" className="auth-label">
                    Create Strong Password
                  </label>
                  <div className="auth-input-wrap">
                    <input
                      id="reg-password"
                      type={showRegPwd ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="auth-input auth-input-pwd"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPwd(!showRegPwd)}
                      className="auth-eye-btn"
                      aria-label={showRegPwd ? "Hide password" : "Show password"}
                      title={showRegPwd ? "Hide password" : "Show password"}
                    >
                      <PasswordEye show={showRegPwd} />
                    </button>
                  </div>
                </div>

                {/* Live Password Strength Criteria */}
                {regPassword.length > 0 && (
                  <div className="auth-pwd-criteria">
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: regPassValidation.criteria.hasMinLength ? "#16a34a" : "var(--text-muted)" }}>
                      {regPassValidation.criteria.hasMinLength ? <CriteriaCheck /> : <CriteriaDot />}
                      <span>8+ characters</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: regPassValidation.criteria.hasUpper ? "#16a34a" : "var(--text-muted)" }}>
                      {regPassValidation.criteria.hasUpper ? <CriteriaCheck /> : <CriteriaDot />}
                      <span>Big letter (A-Z)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: regPassValidation.criteria.hasLower ? "#16a34a" : "var(--text-muted)" }}>
                      {regPassValidation.criteria.hasLower ? <CriteriaCheck /> : <CriteriaDot />}
                      <span>Small letter (a-z)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: regPassValidation.criteria.hasNumber ? "#16a34a" : "var(--text-muted)" }}>
                      {regPassValidation.criteria.hasNumber ? <CriteriaCheck /> : <CriteriaDot />}
                      <span>Number (0-9)</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: regPassValidation.criteria.hasUniqueKey ? "#16a34a" : "var(--text-muted)" }}>
                      {regPassValidation.criteria.hasUniqueKey ? <CriteriaCheck /> : <CriteriaDot />}
                      <span>Symbol (_, -, @, #)</span>
                    </div>
                  </div>
                )}

                {/* Confirm Password */}
                <div className="auth-field">
                  <label htmlFor="reg-confirm-password" className="auth-label">
                    Confirm Password
                  </label>
                  <div className="auth-input-wrap">
                    <input
                      id="reg-confirm-password"
                      type={showRegConfirmPwd ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      className="auth-input auth-input-pwd"
                      style={{
                        borderColor:
                          regConfirmPassword && regPassword !== regConfirmPassword
                            ? "#ef4444"
                            : regConfirmPassword && regPassword === regConfirmPassword
                              ? "#16a34a"
                              : undefined,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirmPwd(!showRegConfirmPwd)}
                      className="auth-eye-btn"
                      aria-label={showRegConfirmPwd ? "Hide confirm password" : "Show confirm password"}
                      title={showRegConfirmPwd ? "Hide password" : "Show password"}
                    >
                      <PasswordEye show={showRegConfirmPwd} />
                    </button>
                  </div>
                  {regConfirmPassword && regPassword !== regConfirmPassword && (
                    <span style={{ color: "#ef4444", fontSize: "0.75rem", fontFamily: "var(--font-outfit)" }}>
                      Passwords do not match
                    </span>
                  )}
                </div>

                {/* Terms of Service & Heartist Community Guidelines */}
                <div className="auth-terms-box">
                  <input
                    type="checkbox"
                    id="agree-terms"
                    checked={agreeToTerms}
                    onChange={(e) => {
                      const isChecked = e.target.checked;
                      setAgreeToTerms(isChecked);
                      if (isChecked) {
                        setShowGuidelinesModal(true);
                      }
                    }}
                    style={{ width: "17px", height: "17px", marginTop: "2px", cursor: "pointer", accentColor: "var(--neon-yellow)", flexShrink: 0 }}
                  />
                  <label htmlFor="agree-terms" style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontFamily: "var(--font-outfit)", cursor: "pointer", lineHeight: 1.45 }}>
                    I agree to the{" "}
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowGuidelinesModal(true);
                      }}
                      style={{ fontSize: "0.8rem", textDecoration: "underline", display: "inline" }}
                    >
                      Terms of Service &amp; Heartist Community Guidelines
                    </button>
                  </label>
                </div>

                {/* Step 2 Back & Submit Controls */}
                <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterStep(1);
                      setError("");
                    }}
                    className="auth-btn-secondary"
                    style={{ flexShrink: 0 }}
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isRegisterDisabled}
                    className="auth-btn-primary"
                    style={{ flex: 1 }}
                    title={
                      isRegistering
                        ? "Creating your account..."
                        : isRegisterFormIncomplete
                          ? "Please fill in all required fields."
                          : isAgeProhibited
                            ? "Registration is restricted to ages 6 and above."
                            : !regPassValidation.isValid
                              ? regPassValidation.errorMessage
                              : regPassword !== regConfirmPassword
                                ? "Passwords do not match."
                                : !agreeToTerms
                                  ? "Please agree to the Terms of Service & Community Guidelines."
                                  : "Create Account"
                    }
                  >
                    {isRegistering && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                    {isRegistering ? "Creating Account..." : "Create Account"}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>

      {/* Upgraded Heartist Code of Honor (Terms & Conditions) Modal with Sticky Header & Footer */}
      {showGuidelinesModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="code-of-honor-title"
          onClick={() => setShowGuidelinesModal(false)}
        >
          <div className="auth-modal-sheet" onClick={(e) => e.stopPropagation()}>
            {/* Sticky Modal Header */}
            <div className="auth-modal-header">
              <div className="auth-modal-title-group">
                <span className="auth-modal-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </span>
                <div>
                  <h2 id="code-of-honor-title" style={{ fontSize: "1.12rem", fontWeight: 800, color: "var(--text-main)", margin: 0 }}>
                    Heartist Code of Honor
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                    Community Guidelines &amp; Terms of Service
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="auth-modal-close"
                onClick={() => setShowGuidelinesModal(false)}
                aria-label="Close Terms and Conditions"
                title="Close"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Scrollable Code of Honor Body */}
            <div className="auth-modal-body custom-scrollbar">
              <div className="auth-modal-intro">
                Welcome to <strong>Heartist</strong>! This portal was created to nurture our faith, inspire creative expression, and foster unity as followers of Christ.
              </div>

              <div className="auth-rule-card">
                <span className="auth-rule-num">01</span>
                <div>
                  <h4 className="auth-rule-title">Christ-Centered &amp; Safe Space</h4>
                  <p className="auth-rule-desc">
                    Keep every interaction respectful, humble, and uplifting. Any form of bullying, harassment, defamation, foul language, or inappropriate conduct is strictly prohibited.
                  </p>
                </div>
              </div>

              <div className="auth-rule-card">
                <span className="auth-rule-num">02</span>
                <div>
                  <h4 className="auth-rule-title">Authentic &amp; God-Honoring Creativity</h4>
                  <p className="auth-rule-desc">
                    Share your artwork, devotions, and reflections with sincerity and honor to God. Respect the creative work of others, and refrain from posting inappropriate content or material that is not your own without permission.
                  </p>
                </div>
              </div>

              <div className="auth-rule-card">
                <span className="auth-rule-num">03</span>
                <div>
                  <h4 className="auth-rule-title">Peace, Prayer &amp; Fellowship</h4>
                  <p className="auth-rule-desc">
                    The prayer wall and community spaces exist to encourage, support, and lift one another up in prayer. Keep all discussions peaceful, gracious, and uplifting.
                  </p>
                </div>
              </div>

              <div className="auth-rule-card">
                <span className="auth-rule-num">04</span>
                <div>
                  <h4 className="auth-rule-title">Privacy &amp; Account Responsibility</h4>
                  <p className="auth-rule-desc">
                    Safeguard your password and personal information. Respect the privacy and confidentiality of your fellow camp attendees, including their personal stories and prayer requests.
                  </p>
                </div>
              </div>

              <div className="auth-rule-card">
                <span className="auth-rule-num">05</span>
                <div>
                  <h4 className="auth-rule-title">Age Eligibility (Ages 6 and Above)</h4>
                  <p className="auth-rule-desc">
                    Heartist Portal is exclusively intended for participants aged 6 years old and above. Children aged 0 to 5 years old are strictly prohibited from creating or holding an independent account to uphold community safety and privacy protection.
                  </p>
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="auth-modal-footer">
              <button
                type="button"
                onClick={() => setShowGuidelinesModal(false)}
                className="auth-btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setAgreeToTerms(true);
                  setShowGuidelinesModal(false);
                }}
                className="auth-btn-primary"
                style={{ flex: 1 }}
              >
                I Agree &amp; Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upgraded Forgot Password Modal (Unified Standard Sheet + 6-Box OTP) */}
      {showForgotPwdModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-pwd-title"
          onClick={() => setShowForgotPwdModal(false)}
        >
          <div className="auth-modal-sheet" style={{ maxWidth: "450px" }} onClick={(e) => e.stopPropagation()}>
            {/* Sticky Header */}
            <div className="auth-modal-header">
              <div className="auth-modal-title-group">
                <span className="auth-modal-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <div>
                  <h2 id="forgot-pwd-title" style={{ fontSize: "1.12rem", fontWeight: 800, color: "var(--text-main)", margin: 0 }}>
                    Reset Password
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                    {forgotStep === "request"
                      ? "Step 1 of 2 — Send a 6-digit code to your email"
                      : "Step 2 of 2 — Enter code & create new password"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="auth-modal-close"
                onClick={() => setShowForgotPwdModal(false)}
                aria-label="Close Reset Password"
                title="Close"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="auth-modal-body custom-scrollbar">
              {/* 2-Step Progress Indicator */}
              <div className="auth-step-bars" aria-hidden="true">
                <div className="auth-step-bar" data-done="true" />
                <div className="auth-step-bar" data-done={forgotStep === "verify" ? "true" : undefined} />
              </div>

              {forgotError && <p className="auth-alert auth-alert-error" style={{ marginBottom: 0 }}>{forgotError}</p>}
              {forgotMessage && <p className="auth-alert auth-alert-success" style={{ marginBottom: 0 }}>{forgotMessage}</p>}

              {forgotStep === "request" ? (
                <form onSubmit={handleRequestResetPassword} className="auth-form">
                  <div className="auth-field">
                    <label htmlFor="forgot-email" className="auth-label">
                      Registered Email Address
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@gmail.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      required
                      autoFocus
                      className="auth-input"
                    />
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                      We&apos;ll send a 6-digit verification code to your registered email inbox.
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => setShowForgotPwdModal(false)}
                      className="auth-btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isForgotLoading || !forgotEmail.trim()}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isForgotLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isForgotLoading ? "Sending Code..." : "Send 6-Digit Code"}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyAndSetNewPassword} className="auth-form">
                  {/* Recipient & Expiry Pill */}
                  <div className="auth-otp-header-card">
                    <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      6-digit reset code sent to
                    </span>
                    <span style={{ fontSize: "0.94rem", fontWeight: 800, color: "var(--text-main)", wordBreak: "break-all" }}>
                      {forgotEmail}
                    </span>
                    <span className="auth-timer-pill" data-expired={forgotCodeExpiry === 0 ? "true" : undefined}>
                      {forgotCodeExpiry > 0
                        ? `Expires in ${Math.floor(forgotCodeExpiry / 60).toString().padStart(2, "0")}:${(forgotCodeExpiry % 60).toString().padStart(2, "0")}`
                        : "Code Expired"}
                    </span>
                  </div>

                  {/* 6-Box OTP Input */}
                  <div className="auth-field">
                    <label className="auth-label" style={{ textAlign: "center" }}>
                      Enter 6-Digit Code
                    </label>
                    <OtpCodeInput
                      value={forgotCode}
                      onChange={setForgotCode}
                      disabled={forgotCodeExpiry === 0 || isForgotLoading}
                      isExpired={forgotCodeExpiry === 0}
                      autoFocus
                      ariaLabel="Password reset 6-digit OTP code"
                    />
                  </div>

                  {/* Resend Code Bar */}
                  <div className="auth-resend-bar">
                    <span style={{ fontSize: "0.79rem", color: "var(--text-muted)" }}>
                      Didn&apos;t receive the code?
                    </span>
                    <button
                      type="button"
                      disabled={forgotResendCooldown > 0 || isForgotResending}
                      onClick={handleResendForgotOtp}
                      className="auth-link-btn"
                      style={{
                        opacity: forgotResendCooldown > 0 || isForgotResending ? 0.5 : 1,
                        cursor: forgotResendCooldown > 0 || isForgotResending ? "not-allowed" : "pointer",
                      }}
                    >
                      {isForgotResending
                        ? "Sending..."
                        : forgotResendCooldown > 0
                          ? `Resend in ${forgotResendCooldown}s`
                          : "Resend Code"}
                    </button>
                  </div>

                  {/* New Password */}
                  <div className="auth-field">
                    <label htmlFor="forgot-new-pwd" className="auth-label">
                      New Password
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="forgot-new-pwd"
                        type={showForgotNewPwd ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        required
                        className="auth-input auth-input-pwd"
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotNewPwd(!showForgotNewPwd)}
                        className="auth-eye-btn"
                        aria-label={showForgotNewPwd ? "Hide new password" : "Show new password"}
                      >
                        <PasswordEye show={showForgotNewPwd} />
                      </button>
                    </div>

                    {forgotNewPassword.length > 0 && (
                      <div className="auth-pwd-criteria">
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: forgotPassValidation.criteria.hasMinLength ? "#16a34a" : "var(--text-muted)" }}>
                          {forgotPassValidation.criteria.hasMinLength ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>8+ characters</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: forgotPassValidation.criteria.hasUpper ? "#16a34a" : "var(--text-muted)" }}>
                          {forgotPassValidation.criteria.hasUpper ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Big letter (A-Z)</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: forgotPassValidation.criteria.hasLower ? "#16a34a" : "var(--text-muted)" }}>
                          {forgotPassValidation.criteria.hasLower ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Small letter (a-z)</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: forgotPassValidation.criteria.hasNumber ? "#16a34a" : "var(--text-muted)" }}>
                          {forgotPassValidation.criteria.hasNumber ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Number (0-9)</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: forgotPassValidation.criteria.hasUniqueKey ? "#16a34a" : "var(--text-muted)" }}>
                          {forgotPassValidation.criteria.hasUniqueKey ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Symbol (_, -, @, #)</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirm New Password */}
                  <div className="auth-field">
                    <label htmlFor="forgot-confirm-pwd" className="auth-label">
                      Confirm New Password
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="forgot-confirm-pwd"
                        type={showForgotConfirmPwd ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        value={forgotConfirmPassword}
                        onChange={(e) => setForgotConfirmPassword(e.target.value)}
                        required
                        className="auth-input auth-input-pwd"
                        style={{
                          borderColor:
                            forgotConfirmPassword && forgotNewPassword !== forgotConfirmPassword
                              ? "#ef4444"
                              : forgotConfirmPassword && forgotNewPassword === forgotConfirmPassword
                                ? "#16a34a"
                                : undefined,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotConfirmPwd(!showForgotConfirmPwd)}
                        className="auth-eye-btn"
                        aria-label={showForgotConfirmPwd ? "Hide confirm password" : "Show confirm password"}
                      >
                        <PasswordEye show={showForgotConfirmPwd} />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep("request");
                        setForgotError("");
                        setForgotMessage("");
                      }}
                      className="auth-btn-secondary"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isForgotLoading || forgotCode.length !== 6 || !forgotPassValidation.isValid || forgotNewPassword !== forgotConfirmPassword || forgotCodeExpiry === 0}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isForgotLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isForgotLoading ? "Updating..." : "Reset Password"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upgraded Change Email Address Modal (Unified 3-Step Standard Sheet + 6-Box OTP) */}
      {showChangeEmailModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-email-title"
          onClick={() => setShowChangeEmailModal(false)}
        >
          <div className="auth-modal-sheet" style={{ maxWidth: "450px" }} onClick={(e) => e.stopPropagation()}>
            {/* Sticky Header */}
            <div className="auth-modal-header">
              <div className="auth-modal-title-group">
                <span className="auth-modal-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </span>
                <div>
                  <h2 id="change-email-title" style={{ fontSize: "1.12rem", fontWeight: 800, color: "var(--text-main)", margin: 0 }}>
                    Change Email Address
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                    {changeEmailStep === "auth"
                      ? "Step 1 of 3 — Verify your current account"
                      : changeEmailStep === "new_email"
                        ? "Step 2 of 3 — Enter your new email address"
                        : "Step 3 of 3 — Verify 6-digit code sent to new email"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="auth-modal-close"
                onClick={() => setShowChangeEmailModal(false)}
                aria-label="Close Change Email Address"
                title="Close"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="auth-modal-body custom-scrollbar">
              {/* 3-Step Progress Indicator */}
              <div className="auth-step-bars-3" aria-hidden="true">
                <div className="auth-step-bar" data-done="true" />
                <div className="auth-step-bar" data-done={changeEmailStep === "new_email" || changeEmailStep === "verify" ? "true" : undefined} />
                <div className="auth-step-bar" data-done={changeEmailStep === "verify" ? "true" : undefined} />
              </div>

              {changeEmailError && <p className="auth-alert auth-alert-error" style={{ marginBottom: 0 }}>{changeEmailError}</p>}
              {changeEmailMessage && <p className="auth-alert auth-alert-success" style={{ marginBottom: 0 }}>{changeEmailMessage}</p>}

              {/* STEP 1: Current Credentials Authentication */}
              {changeEmailStep === "auth" && (
                <form onSubmit={handleVerifyCurrentCredentials} className="auth-form">
                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="change-current-email" className="auth-label">
                        Current Email Address
                      </label>
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 600 }}>
                        Email only
                      </span>
                    </div>
                    <input
                      id="change-current-email"
                      type="email"
                      autoComplete="email"
                      placeholder="old@gmail.com"
                      value={changeCurrentEmail}
                      onChange={(e) => setChangeCurrentEmail(e.target.value)}
                      required
                      autoFocus
                      className="auth-input"
                    />
                  </div>

                  <div className="auth-field">
                    <label htmlFor="change-current-pwd" className="auth-label">
                      Current Password
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="change-current-pwd"
                        type={showChangeCurrentPwd ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your current password"
                        value={changeCurrentPassword}
                        onChange={(e) => setChangeCurrentPassword(e.target.value)}
                        required
                        className="auth-input auth-input-pwd"
                      />
                      <button
                        type="button"
                        onClick={() => setShowChangeCurrentPwd(!showChangeCurrentPwd)}
                        className="auth-eye-btn"
                        aria-label={showChangeCurrentPwd ? "Hide current password" : "Show current password"}
                      >
                        <PasswordEye show={showChangeCurrentPwd} />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => setShowChangeEmailModal(false)}
                      className="auth-btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isChangeEmailLoading || !changeCurrentEmail.trim() || !changeCurrentPassword}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isChangeEmailLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isChangeEmailLoading ? "Verifying..." : "Verify Account"}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: Enter New Email Address */}
              {changeEmailStep === "new_email" && (
                <form onSubmit={handleSendOtpToNewEmail} className="auth-form">
                  <div className="auth-verified-chip">
                    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <span style={{ fontSize: "0.72rem", color: "#16a34a", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Verified Account
                      </span>
                      <span style={{ fontSize: "0.86rem", color: "var(--text-main)", fontWeight: 700, wordBreak: "break-all" }}>
                        {changeCurrentEmail}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={() => {
                        setChangeEmailStep("auth");
                        setChangeEmailError("");
                        setChangeEmailMessage("");
                      }}
                    >
                      Edit
                    </button>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="change-new-email" className="auth-label">
                      New Email Address
                    </label>
                    <input
                      id="change-new-email"
                      type="email"
                      autoComplete="email"
                      placeholder="new@gmail.com"
                      value={changeNewEmail}
                      onChange={(e) => setChangeNewEmail(e.target.value)}
                      required
                      autoFocus
                      className="auth-input"
                    />
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                      We&apos;ll send a 6-digit verification code to confirm this new email address.
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setChangeEmailStep("auth");
                        setChangeEmailError("");
                        setChangeEmailMessage("");
                      }}
                      className="auth-btn-secondary"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isChangeEmailLoading || !changeNewEmail.trim()}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isChangeEmailLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isChangeEmailLoading ? "Sending Code..." : "Send 6-Digit Code"}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: Verify 6-Box OTP Sent to New Email */}
              {changeEmailStep === "verify" && (
                <form onSubmit={handleVerifyAndConfirmEmailChange} className="auth-form">
                  <div className="auth-otp-header-card">
                    <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      6-digit verification code sent to
                    </span>
                    <span style={{ fontSize: "0.94rem", fontWeight: 800, color: "var(--text-main)", wordBreak: "break-all" }}>
                      {changeNewEmail}
                    </span>
                    <span className="auth-timer-pill" data-expired={changeEmailCodeExpiry === 0 ? "true" : undefined}>
                      {changeEmailCodeExpiry > 0
                        ? `Expires in ${Math.floor(changeEmailCodeExpiry / 60).toString().padStart(2, "0")}:${(changeEmailCodeExpiry % 60).toString().padStart(2, "0")}`
                        : "Code Expired"}
                    </span>
                  </div>

                  <div className="auth-field">
                    <label className="auth-label" style={{ textAlign: "center" }}>
                      Enter 6-Digit Code
                    </label>
                    <OtpCodeInput
                      value={changeEmailCode}
                      onChange={setChangeEmailCode}
                      disabled={changeEmailCodeExpiry === 0 || isChangeEmailLoading}
                      isExpired={changeEmailCodeExpiry === 0}
                      autoFocus
                      ariaLabel="Change email 6-digit OTP code"
                    />
                  </div>

                  <div className="auth-resend-bar">
                    <span style={{ fontSize: "0.79rem", color: "var(--text-muted)" }}>
                      Didn&apos;t receive the code?
                    </span>
                    <button
                      type="button"
                      disabled={changeEmailResendCooldown > 0 || isChangeEmailResending}
                      onClick={handleResendChangeEmailOtp}
                      className="auth-link-btn"
                      style={{
                        opacity: changeEmailResendCooldown > 0 || isChangeEmailResending ? 0.5 : 1,
                        cursor: changeEmailResendCooldown > 0 || isChangeEmailResending ? "not-allowed" : "pointer",
                      }}
                    >
                      {isChangeEmailResending
                        ? "Sending..."
                        : changeEmailResendCooldown > 0
                          ? `Resend in ${changeEmailResendCooldown}s`
                          : "Resend Code"}
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setChangeEmailStep("new_email");
                        setChangeEmailError("");
                        setChangeEmailMessage("");
                      }}
                      className="auth-btn-secondary"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isChangeEmailLoading || changeEmailCode.length !== 6 || changeEmailCodeExpiry === 0}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isChangeEmailLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isChangeEmailLoading ? "Updating..." : "Confirm New Email"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Successfully Registered Pop-up Modal (Calibrated for Dark & Light Mode) */}
      {showSuccessModal && (
        <div className="auth-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="reg-success-title">
          <div className="auth-modal-sheet" style={{ maxWidth: "410px", padding: "28px 24px", textAlign: "center", alignItems: "center" }}>
            <div style={{
              width: "62px",
              height: "62px",
              borderRadius: "50%",
              background: "rgba(34, 197, 94, 0.14)",
              border: "2px solid #16a34a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "16px",
              color: "#16a34a",
            }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>

            <h3 id="reg-success-title" style={{ margin: "0 0 8px", color: "var(--text-main)", fontSize: "1.35rem", fontWeight: 900 }}>
              Successfully Registered!
            </h3>

            <p style={{ margin: "0 0 18px", color: "var(--text-muted)", fontSize: "0.88rem", lineHeight: 1.5 }}>
              Maligayang pagdating sa Heartist! Matagumpay nang na-verify ang iyong email address. Maaari ka nang mag-sign in gamit ang iyong email at password.
            </p>

            <div className="auth-verified-chip" style={{ justifyContent: "center", marginBottom: "20px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span style={{ color: "var(--text-main)", fontWeight: 800, fontSize: "0.88rem", wordBreak: "break-all" }}>
                {loginIdentifier || regEmail}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                setActiveTab("login");
                setMessage("Account verified! Please enter your password to sign in.");
              }}
              className="auth-btn-primary"
            >
              Proceed to Sign In
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
