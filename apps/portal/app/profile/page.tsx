"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import HeartistLogo from "@/components/HeartistLogo";
import CustomDropdown from "@/components/CustomDropdown";
import Cropper from 'react-easy-crop';
import { getCroppedImg } from "@/utils/cropImage";
import { supabase, createEphemeralClient } from "@/lib/supabase";
import { fetchSystemSetting } from "@/lib/fusionSync";
import { formatCapitalizedName, formatFullName } from "@/utils/formatName";
import { validatePasswordStrength } from "@/utils/passwordValidation";
import BadgeIcon, { BadgePill, getBadgeDefinition, normalizeBadgeId } from "@/components/BadgeIcon";
import OtpCodeInput from "@/components/OtpCodeInput";
import { Sk } from "@/components/PortalSkeletons";

/**
 * Standard high-contrast eye / eye-off toggle icon matching the Member Portal login screen.
 */
const PasswordEye = ({ show }: { show: boolean }) => (
  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
    {show ? (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    ) : (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )}
  </span>
);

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


const BASE_ROLES = [
  { id: "first-timer", title: "First-timer", label: "First-timer", color: "#22C55E" },
  { id: "camp-veteran", title: "Camp Veteran", label: "Camp Veteran", color: "#F59E0B" },
  { id: "supporter", title: "Supporter", label: "Supporter", color: "#EC4899" },
];

function getRoleBadgeItem(roleId: string) {
  if (!roleId) return BASE_ROLES[0];
  const def = getBadgeDefinition(roleId);
  return { id: def.id, title: def.label, label: def.label, color: def.color };
}

function calculateAge(birthDateString: string): number {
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

export default function ProfilePage() {
  const [activeUser, setActiveUser] = useState<any>(null);
  const [isAdminProfile, setIsAdminProfile] = useState(false);
  const [cooldownEnd, setCooldownEnd] = useState<Date | null>(null);
  
  const [regFirstName, setRegFirstName] = useState("");
  const [regMiddleName, setRegMiddleName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regBirthDate, setRegBirthDate] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regContact, setRegContact] = useState("");
  const [regBadge, setRegBadge] = useState(BASE_ROLES[0].id);
  const [adminAssignedBadge, setAdminAssignedBadge] = useState<string | null>(null);
  const [selectedAvatar, setSelectedAvatar] = useState("");
  const [highlightBadge, setHighlightBadge] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Password modal state (with Old Password + OTP Verification)
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [pwdModalStep, setPwdModalStep] = useState<"request" | "verify">("request");
  const [pwdModalMode, setPwdModalMode] = useState<"with_old" | "forgot">("with_old");
  const [oldPassword, setOldPassword] = useState("");
  const [showOldPwd, setShowOldPwd] = useState(false);
  const [pwdOtpCode, setPwdOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showConfirmNewPwd, setShowConfirmNewPwd] = useState(false);
  const newPassValidation = validatePasswordStrength(newPassword);
  const [isPwdLoading, setIsPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [pwdMessage, setPwdMessage] = useState("");
  const [pwdCodeExpiry, setPwdCodeExpiry] = useState(120);
  const [pwdResendCooldown, setPwdResendCooldown] = useState(60);
  const [isPwdResending, setIsPwdResending] = useState(false);

  // Change Email Address modal state
  const [showChangeEmailModal, setShowChangeEmailModal] = useState(false);
  const [changeEmailStep, setChangeEmailStep] = useState<"request" | "verify">("request");
  const [changeCurrentPassword, setChangeCurrentPassword] = useState("");
  const [showChangeEmailPwd, setShowChangeEmailPwd] = useState(false);
  const [changeNewEmail, setChangeNewEmail] = useState("");
  const [changeEmailCode, setChangeEmailCode] = useState("");
  const [isChangeEmailLoading, setIsChangeEmailLoading] = useState(false);
  const [changeEmailError, setChangeEmailError] = useState("");
  const [changeEmailMessage, setChangeEmailMessage] = useState("");
  const [changeEmailCodeExpiry, setChangeEmailCodeExpiry] = useState(120);
  const [changeEmailResendCooldown, setChangeEmailResendCooldown] = useState(60);
  const [isChangeEmailResending, setIsChangeEmailResending] = useState(false);

  // Cropper States
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

  // Delete Account modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteCountdown, setDeleteCountdown] = useState(5);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Invalid Birthday modal state (ages 0-5 prohibited)
  const [showInvalidBirthdayModal, setShowInvalidBirthdayModal] = useState(false);

  useEffect(() => {
    let timer: any = null;
    if (showDeleteModal && deleteCountdown > 0) {
      timer = setInterval(() => {
        setDeleteCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showDeleteModal, deleteCountdown]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Timers for OTP modals
  useEffect(() => {
    let timer: any;
    if (showPwdModal && pwdModalStep === "verify") {
      timer = setInterval(() => {
        setPwdCodeExpiry((prev) => (prev > 0 ? prev - 1 : 0));
        setPwdResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [showPwdModal, pwdModalStep]);

  useEffect(() => {
    let timer: any;
    if (showChangeEmailModal && changeEmailStep === "verify") {
      timer = setInterval(() => {
        setChangeEmailCodeExpiry((prev) => (prev > 0 ? prev - 1 : 0));
        setChangeEmailResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [showChangeEmailModal, changeEmailStep]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCropImageSrc(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const onCropComplete = useCallback((croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const showCroppedImage = async () => {
    try {
      if (cropImageSrc && croppedAreaPixels) {
        const croppedImageBase64 = await getCroppedImg(cropImageSrc, croppedAreaPixels);
        setSelectedAvatar(croppedImageBase64);
        setCropImageSrc(null);
      }
    } catch (e) {
      console.error(e);
      setError("Failed to crop image.");
    }
  };

  useEffect(() => {
    let profileSub: any = null;
    if (typeof window !== "undefined") {
      const fetchProfile = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          window.location.href = "/login";
          return;
        }
        
        let adminEmails = await fetchSystemSetting("admin_emails");
        if (typeof adminEmails === "string") {
          try { adminEmails = JSON.parse(adminEmails); } catch(e) {}
        }
        if (!Array.isArray(adminEmails)) adminEmails = ["heartistrichford@gmail.com"];
        const isAdmin = adminEmails.includes(user.email);
        setIsAdminProfile(isAdmin);

        const { data: profile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (profile) {
          const middleName = profile.middle_name || user.user_metadata?.middle_name || "";
          const userBadge = profile.badge || BASE_ROLES[0].id;
          
          // Check if user has an admin-assigned badge outside the standard 3 roles
          const isBaseRole = BASE_ROLES.some(r => r.id === userBadge);
          if (!isBaseRole && userBadge.toLowerCase() !== "admin") {
            setAdminAssignedBadge(userBadge);
          } else {
            setAdminAssignedBadge(null);
          }

          const cleanFirst = formatCapitalizedName(profile.first_name);
          const cleanMiddle = formatCapitalizedName(middleName);
          const cleanLast = formatCapitalizedName(profile.last_name);

          const userObj = {
            id: profile.id,
            avatar: profile.avatar_url,
            firstName: cleanFirst,
            middleName: cleanMiddle,
            lastName: cleanLast,
            age: profile.age,
            birthDate: profile.birth_date,
            email: profile.email,
            contact: profile.contact_number,
            badge: profile.badge,
            team: profile.team,
            last_profile_edit: profile.last_profile_edit
          };
          setActiveUser(userObj);
          localStorage.setItem("activeUser", JSON.stringify(userObj));
          
          setRegFirstName(cleanFirst);
          setRegMiddleName(cleanMiddle);
          setRegLastName(cleanLast);
          setRegBirthDate(profile.birth_date || "");
          setRegEmail(profile.email || "");
          setRegContact(profile.contact_number || "");
          setRegBadge(isAdmin ? "Admin" : userBadge);

          if (isAdmin) {
             const savedAvatar = profile.avatar_url;
             if (savedAvatar && savedAvatar.length > 10) {
               setSelectedAvatar(savedAvatar);
             } else {
               setSelectedAvatar("");
             }
           } else if (profile.avatar_url) {
              setSelectedAvatar(profile.avatar_url);
           }
        }

        profileSub = supabase
          .channel(`profile_realtime_${user.id}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${user.id}`
            },
            (payload: any) => {
              const updated = payload.new;
              if (updated) {
                const newBadge = updated.badge || BASE_ROLES[0].id;
                const isBase = BASE_ROLES.some(r => r.id === newBadge);
                if (!isBase && (newBadge || "").toLowerCase() !== "admin") {
                  setAdminAssignedBadge(newBadge);
                } else {
                  setAdminAssignedBadge(null);
                }
                setRegBadge(isAdmin ? "Admin" : newBadge);
                setActiveUser((prev: any) => ({
                  ...prev,
                  badge: newBadge,
                  team: updated.team,
                  avatar: updated.avatar_url
                }));
              }
            }
          )
          .subscribe();
      };

      fetchProfile();
    }

    return () => {
      if (profileSub) {
        supabase.removeChannel(profileSub);
      }
    };
  }, []);

  const performSmoothScrollToBadge = useCallback(() => {
    const el = document.getElementById("profile-badge-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightBadge(true);
      setTimeout(() => {
        setHighlightBadge(false);
      }, 3500);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkAndScroll = () => {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      if (params.get("scrollTo") === "badge" || hash === "#badge") {
        setTimeout(performSmoothScrollToBadge, 350);
        setTimeout(performSmoothScrollToBadge, 850);
      }
    };

    checkAndScroll();

    const handleBadgeUpdated = () => {
      const activeStr = localStorage.getItem("activeUser");
      if (activeStr) {
        try {
          const u = JSON.parse(activeStr);
          const isBaseRole = BASE_ROLES.some(r => r.id === u.badge);
          if (!isBaseRole && (u.badge || "").toLowerCase() !== "admin") {
            setAdminAssignedBadge(u.badge);
          } else {
            setAdminAssignedBadge(null);
          }
          setActiveUser((prev: any) => ({ ...prev, badge: u.badge }));
          setRegBadge(u.badge);
        } catch(e) {}
      }
      setTimeout(performSmoothScrollToBadge, 250);
    };

    window.addEventListener("badge_updated", handleBadgeUpdated);
    window.addEventListener("popstate", checkAndScroll);

    return () => {
      window.removeEventListener("badge_updated", handleBadgeUpdated);
      window.removeEventListener("popstate", checkAndScroll);
    };
  }, [performSmoothScrollToBadge]);

  useEffect(() => {
    if (typeof window !== "undefined" && isAdminProfile && activeUser) {
       const oldName = "AdminRichford";
       const newName = activeUser.firstName;
       if (newName === oldName) return; 

       const lsUpdates = [
         { key: "fusionInbox", fn: (data: any) => {
             let changed = false;
             for (const u in data) {
               data[u] = data[u].map((m: any) => { if (m.senderName === oldName) { m.senderName = newName; changed = true; } return m; });
             }
             return changed ? data : null;
         }},
         { key: "communityAnnouncements", fn: (data: any) => {
             let changed = false;
             const newData = data.map((a: any) => { if (a.author === oldName) { a.author = newName; changed = true; } return a; });
             return changed ? newData : null;
         }},
         { key: "fusionCommunityPosts", fn: (data: any) => {
             let changed = false;
             const newData = data.map((p: any) => {
                 if (p.name === oldName) { p.name = newName; changed = true; }
                 if (p.realName === oldName) { p.realName = newName; changed = true; }
                 if (p.username === oldName) { p.username = newName; changed = true; }
                 if (p.authorId === oldName) { p.authorId = newName; changed = true; }
                 p.comments = (p.comments || []).map((c: any) => {
                    if (c.author === oldName) { c.author = newName; changed = true; }
                    c.replies = (c.replies || []).map((r: any) => { if (r.author === oldName) { r.author = newName; changed = true; } return r; });
                    return c;
                 });
                 return p;
             });
             return changed ? newData : null;
         }},
         { key: "fusionPrayers", fn: (data: any) => {
             let changed = false;
             const newData = data.map((p: any) => { if (p.name === oldName) { p.name = newName; changed = true; } return p; });
             return changed ? newData : null;
         }},
         { key: "registeredAccounts", fn: (data: any) => {
             let changed = false;
             const newData = data.map((a: any) => { if (a.firstName === oldName) { a.firstName = newName; changed = true; } return a; });
             return changed ? newData : null;
         }}
       ];

       lsUpdates.forEach(({key, fn}) => {
         const item = localStorage.getItem(key);
         if (item) {
           try { 
              const result = fn(JSON.parse(item));
              if (result !== null) localStorage.setItem(key, JSON.stringify(result));
           } catch(e){}
         }
       });
    }
  }, [isAdminProfile, activeUser]);

  const [isUpdating, setIsUpdating] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setError("");
    
    if (isAdminProfile) {
      if (!regFirstName || !regEmail) {
        setError("Name and Email are required.");
        return;
      }
      const nameRegex = /^[A-Za-z\s]+$/;
      if (!nameRegex.test(regFirstName.trim())) {
        setError("First Name must only contain letters.");
        return;
      }
    } else {
      if (!regFirstName || !regLastName || !regEmail) {
        setError("First Name, Last Name, and Email are required.");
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

      if (!regBirthDate) {
        setError("Please select a birthday.");
        return;
      }

      const computedAge = calculateAge(regBirthDate);
      if (computedAge <= 5) {
        setShowInvalidBirthdayModal(true);
        setError("Invalid Birthday. Age must be at least 6 years old.");
        return;
      }
    }

    setIsUpdating(true);

    try {
      let finalAvatarUrl = selectedAvatar;

      // If selectedAvatar is a base64 string, upload to Supabase Storage
      if (selectedAvatar && selectedAvatar.startsWith("data:image")) {
        const res = await fetch(selectedAvatar);
        const blob = await res.blob();
        
        const filePath = `${activeUser.id}-${Date.now()}.png`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, blob, {
            contentType: "image/png",
            upsert: true
          });
          
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("avatars")
          .getPublicUrl(filePath);

        finalAvatarUrl = publicUrlData.publicUrl;
      }

      const cleanFirst = formatCapitalizedName(regFirstName.trim());
      const cleanMiddle = formatCapitalizedName(regMiddleName.trim());
      const cleanLast = isAdminProfile ? "" : formatCapitalizedName(regLastName.trim());

      // Update Database
      const profileUpdates: any = {
        first_name: cleanFirst,
        avatar_url: finalAvatarUrl,
        email: regEmail.trim(),
        age: ""
      };
      
      if (!isAdminProfile) {
        profileUpdates.last_name = cleanLast;
        profileUpdates.birth_date = regBirthDate;
        profileUpdates.contact_number = regContact.trim();
        profileUpdates.badge = regBadge;
        profileUpdates.last_profile_edit = new Date().toISOString();
      }

      const { error: updateError } = await supabase
        .from("profiles")
        .update(profileUpdates)
        .eq("id", activeUser.id);

      if (updateError) throw updateError;

      // Update Auth metadata
      const updateAuthPayload: any = {
        data: {
          first_name: cleanFirst,
          middle_name: cleanMiddle,
          last_name: cleanLast,
          birth_date: isAdminProfile ? "" : regBirthDate,
          contact_number: isAdminProfile ? "" : regContact.trim(),
          badge: isAdminProfile ? "Admin" : regBadge
        }
      };
      
      const { error: authUpdateError } = await supabase.auth.updateUser(updateAuthPayload);
      if (authUpdateError) throw authUpdateError;

      // Attempt updating middle_name in profiles if column exists
      try {
        await supabase.from("profiles").update({ middle_name: cleanMiddle }).eq("id", activeUser.id);
      } catch(e) {}

      // Save user default badge to system_settings
      if (!isAdminProfile && !adminAssignedBadge && regBadge) {
        try {
          const { data: currSetting } = await supabase
            .from("system_settings")
            .select("value")
            .eq("id", "user_default_badges")
            .maybeSingle();
          const currMap = (currSetting?.value && typeof currSetting.value === "object") ? currSetting.value : {};
          currMap[activeUser.id] = regBadge;
          await supabase.from("system_settings").upsert({
            id: "user_default_badges",
            value: currMap,
            updated_at: new Date().toISOString()
          });
        } catch(e) {}
      }

      const updatedUser = {
        ...activeUser,
        avatar: finalAvatarUrl,
        firstName: cleanFirst,
        middleName: cleanMiddle,
        lastName: cleanLast,
        age: "",
        birthDate: isAdminProfile ? "" : regBirthDate,
        email: regEmail.trim(),
        contact: isAdminProfile ? "" : regContact.trim(),
        badge: isAdminProfile ? "Admin" : regBadge,
        team: activeUser.team
      };

      // Keep localStorage activeUser updated for fallback
      localStorage.setItem("activeUser", JSON.stringify(updatedUser));
      setActiveUser(updatedUser);
      setSelectedAvatar(finalAvatarUrl);
      
      if (isAdminProfile && activeUser.firstName !== regFirstName.trim()) {
        const oldName = activeUser.firstName;
        const newName = regFirstName.trim();
        
        try { await supabase.from("prayers").update({ author_name: newName }).eq("author_name", oldName); } catch(e) {}
        
        const lsUpdates = [
          { key: "fusionInbox", fn: (data: any) => {
              for (const u in data) {
                data[u] = data[u].map((m: any) => { if (m.senderName === oldName) m.senderName = newName; return m; });
              }
              return data;
          }},
          { key: "communityAnnouncements", fn: (data: any) => data.map((a: any) => { if (a.author === oldName) a.author = newName; return a; }) },
          { key: "fusionCommunityPosts", fn: (data: any) => data.map((p: any) => {
              if (p.name === oldName) p.name = newName;
              if (p.realName === oldName) p.realName = newName;
              if (p.username === oldName) p.username = newName;
              if (p.authorId === oldName) p.authorId = newName;
              p.comments = (p.comments || []).map((c: any) => {
                 if (c.author === oldName) c.author = newName;
                 c.replies = (c.replies || []).map((r: any) => { if (r.author === oldName) r.author = newName; return r; });
                 return c;
              });
              return p;
          }) },
          { key: "fusionPrayers", fn: (data: any) => data.map((p: any) => { if (p.name === oldName) p.name = newName; return p; }) }
        ];
        
        lsUpdates.forEach(({key, fn}) => {
          const item = localStorage.getItem(key);
          if (item) {
            try { localStorage.setItem(key, JSON.stringify(fn(JSON.parse(item)))); } catch(e){}
          }
        });
      }

      setMessage("Profile successfully updated!");
      setTimeout(() => setMessage(""), 4000);

    } catch (err: any) {
      console.error(err);
      setError(typeof err === "object" ? JSON.stringify(err) : (err.message || "Failed to update profile."));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleForceResetCooldown = async () => {
    if (!activeUser || !activeUser.id) return;
    setIsUpdating(true);
    try {
      const { error } = await supabase.from('profiles').update({ last_profile_edit: null }).eq('id', activeUser.id);
      if (error) throw error;
      setCooldownEnd(null);
      setMessage("Cooldown successfully reset! You can now update your profile.");
      setTimeout(() => setMessage(""), 5000);
    } catch(e) {
      console.error(e);
      setError("Failed to reset cooldown.");
    }
    setIsUpdating(false);
  };

  // --- PASSWORD CHANGE / FORGOT PASSWORD (OTP) HANDLERS ---
  const handleRequestPasswordOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPwdLoading) return;
    setPwdError("");
    setPwdMessage("");

    const targetEmail = regEmail || activeUser?.email;
    if (!targetEmail) {
      setPwdError("Account email not found. Please reload the page.");
      return;
    }

    // If changing with old password, verify old password first
    if (pwdModalMode === "with_old") {
      if (!oldPassword) {
        setPwdError("Please enter your current password.");
        return;
      }

      setIsPwdLoading(true);
      try {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: targetEmail,
          password: oldPassword
        });

        if (authError) {
          setPwdError("Incorrect old password. If you forgot your password, click 'Forgot Password?' below.");
          setIsPwdLoading(false);
          return;
        }
      } catch (err: any) {
        setPwdError("Verification failed. Please check your old password and try again.");
        setIsPwdLoading(false);
        return;
      }
    }

    setIsPwdLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail);
      if (resetError) throw resetError;

      setPwdModalStep("verify");
      setPwdCodeExpiry(120);
      setPwdResendCooldown(60);
      setPwdOtpCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwdMessage(`A 6-digit OTP code has been sent to ${targetEmail}. Enter it below to set your new password.`);
    } catch (err: any) {
      setPwdError(err.message || "Failed to send reset code. Please try again.");
    } finally {
      setIsPwdLoading(false);
    }
  };

  const handleResendPasswordOtp = async () => {
    if (pwdResendCooldown > 0 || isPwdResending) return;
    setIsPwdResending(true);
    setPwdError("");
    setPwdMessage("");
    try {
      const targetEmail = regEmail || activeUser?.email;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(targetEmail);
      if (resetError) throw resetError;
      setPwdMessage(`A new 6-digit OTP code has been sent to ${targetEmail}.`);
      setPwdCodeExpiry(120);
      setPwdResendCooldown(60);
      setPwdOtpCode("");
    } catch (err: any) {
      const msg = err.message || "Failed to resend code. Please try again.";
      if (/rate limit|rate exceeded|too many requests/i.test(msg)) {
        setPwdError("Email rate limit reached. Please wait a few minutes before requesting another code.");
      } else {
        setPwdError(msg);
      }
    } finally {
      setIsPwdResending(false);
    }
  };

  const handleVerifyAndSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPwdLoading) return;
    if (pwdCodeExpiry === 0) {
      setPwdError("The OTP code has expired. Please request a new code.");
      return;
    }

    const code = pwdOtpCode.trim();
    if (!code || code.length !== 6) {
      setPwdError("Please enter the 6-digit OTP code.");
      return;
    }

    const newPassCheck = validatePasswordStrength(newPassword);
    if (!newPassCheck.isValid) {
      setPwdError(newPassCheck.errorMessage);
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPwdError("New passwords do not match.");
      return;
    }

    setIsPwdLoading(true);
    setPwdError("");
    try {
      const targetEmail = regEmail || activeUser?.email;

      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token: code,
        type: "recovery"
      });

      if (verifyError) throw verifyError;

      // Check conflict for new password against other users with the same First Name
      const myFirstName = activeUser?.firstName;
      if (myFirstName) {
        const formattedMyFirst = formatCapitalizedName(myFirstName.trim());
        const { data: conflictProfiles } = await supabase
          .from("profiles")
          .select("email")
          .ilike("first_name", formattedMyFirst);

        const candidateResetEmails = (conflictProfiles || [])
          .map((p) => p.email)
          .filter((e) => e && e.toLowerCase() !== targetEmail.toLowerCase());

        if (candidateResetEmails.length > 0) {
          const conflictResults = await Promise.all(
            candidateResetEmails.map(async (candEmail) => {
              try {
                const ephem = createEphemeralClient();
                const { data: testAuth, error: testAuthError } = await ephem.auth.signInWithPassword({
                  email: candEmail,
                  password: newPassword,
                });
                return Boolean(testAuth?.user && !testAuthError);
              } catch (e) {
                return false;
              }
            })
          );

          if (conflictResults.some(Boolean)) {
            setPwdError("Your password is invalid. Please change your password.");
            return;
          }
        }
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      setShowPwdModal(false);
      setPwdModalStep("request");
      setOldPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwdOtpCode("");
      setMessage("Password successfully updated with OTP!");
      setTimeout(() => setMessage(""), 5000);
      setPwdError("");
    } catch (err: any) {
      setPwdError(err.message || "Invalid or expired OTP code. Please try requesting a new one.");
    } finally {
      setIsPwdLoading(false);
    }
  };

  // --- CHANGE EMAIL (OTP) HANDLERS ---
  const handleRequestChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isChangeEmailLoading) return;
    setChangeEmailError("");
    setChangeEmailMessage("");

    const currentPwd = changeCurrentPassword;
    const newEmail = changeNewEmail.trim();

    if (!currentPwd || !newEmail) {
      setChangeEmailError("Please enter your current password and new email.");
      return;
    }

    if (!newEmail.includes("@") || !newEmail.includes(".")) {
      setChangeEmailError("Please enter a valid new email address.");
      return;
    }

    if (newEmail.toLowerCase() === regEmail.toLowerCase()) {
      setChangeEmailError("The new email address cannot be the same as your current email.");
      return;
    }

    setIsChangeEmailLoading(true);
    try {
      // 1. Check if new email is already taken in profiles
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", newEmail)
        .maybeSingle();

      if (existingProfile) {
        setChangeEmailError("This new email address is already registered to another account.");
        return;
      }

      // 2. Re-authenticate user to verify password
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: regEmail.trim(),
        password: currentPwd
      });

      if (authError) {
        setChangeEmailError("Incorrect current password. Please verify and try again.");
        return;
      }

      // 3. Trigger Supabase to send OTP to new email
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
      setChangeEmailError(err.message || "Failed to initiate email change. Please check credentials and try again.");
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

      // 1. Verify OTP with Supabase Auth
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: newEmail,
        token: code,
        type: "email_change"
      });

      if (verifyError) throw verifyError;

      // 2. Update email in PostgreSQL profiles table
      if (activeUser?.id) {
        await supabase
          .from("profiles")
          .update({ email: newEmail })
          .eq("id", activeUser.id);
      }

      // 3. Update local state
      setRegEmail(newEmail);
      const updatedUser = { ...activeUser, email: newEmail };
      setActiveUser(updatedUser);
      localStorage.setItem("activeUser", JSON.stringify(updatedUser));

      setShowChangeEmailModal(false);
      setChangeEmailStep("request");
      setMessage("Email address successfully verified & updated with OTP!");
      setTimeout(() => setMessage(""), 5000);
      setChangeEmailError("");
    } catch (err: any) {
      setChangeEmailError(err.message || "Invalid or expired OTP code. Please check the code and try again.");
    } finally {
      setIsChangeEmailLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteCountdown > 0 || isDeletingAccount) return;
    setIsDeletingAccount(true);
    setDeleteError("");
    try {
      const userId = activeUser?.id;
      const userEmail = activeUser?.email;

      if (userId) {
        try {
          await supabase.from("notifications").delete().eq("recipient_id", userId);
        } catch (e) {}

        try {
          await supabase.from("penalties").delete().eq("user_id", userId);
        } catch (e) {}

        try {
          await supabase.from("profiles").delete().eq("id", userId);
        } catch (e) {}

        if (selectedAvatar && selectedAvatar.includes("avatars") && !selectedAvatar.includes("default_avatar")) {
          try {
            const fileName = selectedAvatar.split("/").pop();
            if (fileName && fileName !== "default_avatar.jpg") {
              await supabase.storage.from("avatars").remove([fileName]);
            }
          } catch (e) {}
        }
      }

      localStorage.removeItem("activeUser");
      localStorage.removeItem("heartist_active_user");
      if (userEmail && localStorage.getItem("heartistRememberMeEmail") === userEmail) {
        localStorage.removeItem("heartistRememberMeEmail");
        localStorage.removeItem("heartistRememberMe");
      }

      const savedAccounts = localStorage.getItem("registeredAccounts");
      if (savedAccounts) {
        try {
          const parsed = JSON.parse(savedAccounts);
          const updated = parsed.filter((a: any) => a.email !== userEmail && a.id !== userId);
          localStorage.setItem("registeredAccounts", JSON.stringify(updated));
        } catch (e) {}
      }

      try {
        await supabase.auth.signOut();
      } catch (e) {}

      window.location.href = "/login";
    } catch (err: any) {
      console.error("Delete account error:", err);
      setDeleteError(err.message || "Failed to delete account. Please try again.");
      setIsDeletingAccount(false);
    }
  };

  if (!activeUser) {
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

  // Available Camper Badge options:
  // When an admin assigns a custom role, lock to that role. When removed/default, user can freely pick between the 3 base roles.
  const availableBadgeOptions = adminAssignedBadge
    ? [getRoleBadgeItem(adminAssignedBadge)]
    : BASE_ROLES;

  const isUnderageInProfile = !isAdminProfile && regBirthDate ? calculateAge(regBirthDate) <= 5 : false;

  const DEFAULT_PROFILE_AVATAR =
    "https://zdnmideipijqfehgzmos.supabase.co/storage/v1/object/public/avatars/default_avatar.jpg";
  const resolvedAvatarSrc =
    selectedAvatar &&
    typeof selectedAvatar === "string" &&
    selectedAvatar.length > 10 &&
    (selectedAvatar.startsWith("http") || selectedAvatar.startsWith("data:image/") || selectedAvatar.startsWith("/"))
      ? selectedAvatar
      : activeUser.avatar &&
          typeof activeUser.avatar === "string" &&
          activeUser.avatar.length > 10 &&
          (activeUser.avatar.startsWith("http") || activeUser.avatar.startsWith("data:image/") || activeUser.avatar.startsWith("/"))
        ? activeUser.avatar
        : DEFAULT_PROFILE_AVATAR;
  const hasCustomAvatar = Boolean(selectedAvatar && selectedAvatar !== DEFAULT_PROFILE_AVATAR);

  return (
    <main className="profile-page-shell">
      {/* Top-Left Back Button (Unified with Member Portal Login) */}
      <Link href="/" aria-label="Back to Portal Home" className="auth-back-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      </Link>

      {/* Unified Member Profile Card (Matches Login Standard Card Design) */}
      <div className="auth-card" style={{ maxWidth: "500px" }}>
        {/* Single Interactive Profile Hero (No Duplicate Avatar) */}
        <div className="profile-hero">
          <div
            className="profile-avatar-trigger"
            role="button"
            tabIndex={0}
            onClick={() => document.getElementById("avatar-upload-input")?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                document.getElementById("avatar-upload-input")?.click();
              }
            }}
            title="Tap to change profile photo"
          >
            <div
              className="profile-avatar-ring"
              style={{
                border: `3px solid ${activeUser.team && activeUser.team !== "none" ? activeUser.team : "var(--neon-yellow)"}`,
              }}
            >
              <img
                src={resolvedAvatarSrc}
                alt="Profile"
                onError={(e) => {
                  if (e.currentTarget.src !== DEFAULT_PROFILE_AVATAR) {
                    e.currentTarget.src = DEFAULT_PROFILE_AVATAR;
                  }
                }}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <span className="profile-avatar-edit-dot" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </div>

          <input
            type="file"
            id="avatar-upload-input"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleImageUpload}
          />

          <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 900, color: "var(--text-main)", fontFamily: "var(--font-outfit)" }}>
            {formatCapitalizedName(activeUser.firstName)}
            {activeUser.middleName ? ` ${formatCapitalizedName(activeUser.middleName)}` : ""}{" "}
            {formatCapitalizedName(activeUser.lastName)}
          </h1>

          {(() => {
            const currentBadgeId = isAdminProfile ? "Admin" : (regBadge || activeUser?.badge || "first-timer");
            const badgeDef = getBadgeDefinition(currentBadgeId);
            return (
              <div
                id="profile-badge-section"
                style={{
                  margin: "8px 0 4px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "5px 14px",
                  borderRadius: "999px",
                  background: `${badgeDef.color}18`,
                  border: `1.5px solid ${badgeDef.color}${highlightBadge ? "FF" : "55"}`,
                  color: badgeDef.color,
                  fontFamily: "var(--font-outfit)",
                  fontWeight: 700,
                  fontSize: "0.86rem",
                  boxShadow: highlightBadge ? `0 0 22px ${badgeDef.color}` : "none",
                  transform: highlightBadge ? "scale(1.1)" : "scale(1)",
                  transition: "all 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
                }}
              >
                <BadgeIcon badge={currentBadgeId} size={16} color={badgeDef.color} />
                <span>{badgeDef.label}</span>
              </div>
            );
          })()}

          {activeUser.team && activeUser.team !== "none" && (
            <p style={{ margin: "2px 0 0", color: activeUser.team, textTransform: "capitalize", fontWeight: 800, fontSize: "0.85rem", fontFamily: "var(--font-outfit)" }}>
              Team {activeUser.team}
            </p>
          )}

          {/* Compact Photo Controls */}
          <div className="profile-photo-actions">
            <button
              type="button"
              className="profile-photo-pill"
              onClick={() => document.getElementById("avatar-upload-input")?.click()}
            >
              Change Photo
            </button>
            {hasCustomAvatar && (
              <button
                type="button"
                className="profile-photo-pill"
                onClick={() => setSelectedAvatar(DEFAULT_PROFILE_AVATAR)}
              >
                Revert to Default
              </button>
            )}
          </div>
        </div>

        {/* Inline Feedback Alerts */}
        {message && <p className="auth-alert auth-alert-success">{message}</p>}
        {error && <p className="auth-alert auth-alert-error">{error}</p>}

        {/* Main Profile Form */}
        <form onSubmit={handleUpdate} className="auth-form">
          <p className="profile-section-title">Personal Information</p>

          {/* First & Last Name */}
          <div className={isAdminProfile ? "auth-field" : "auth-two-col"}>
            <div className="auth-field">
              <label htmlFor="profile-first-name" className="auth-label">
                First Name
              </label>
              <input
                id="profile-first-name"
                type="text"
                value={regFirstName}
                onChange={(e) => setRegFirstName(formatCapitalizedName(e.target.value))}
                className="auth-input"
                style={{ textTransform: "capitalize" }}
              />
            </div>

            {!isAdminProfile && (
              <div className="auth-field">
                <label htmlFor="profile-last-name" className="auth-label">
                  Last Name
                </label>
                <input
                  id="profile-last-name"
                  type="text"
                  value={regLastName}
                  onChange={(e) => setRegLastName(formatCapitalizedName(e.target.value))}
                  className="auth-input"
                  style={{ textTransform: "capitalize" }}
                />
              </div>
            )}
          </div>

          {!isAdminProfile && (
            <>
              <div className="auth-field">
                <label htmlFor="profile-middle-name" className="auth-label">
                  Middle Name <span className="auth-label-optional">(Optional)</span>
                </label>
                <input
                  id="profile-middle-name"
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
                    <label htmlFor="profile-birthday" className="auth-label">
                      Birthday
                    </label>
                    {regBirthDate && (
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          color: isUnderageInProfile ? "#ef4444" : "var(--neon-yellow)",
                        }}
                      >
                        {calculateAge(regBirthDate)} yrs
                      </span>
                    )}
                  </div>
                  <input
                    id="profile-birthday"
                    type="date"
                    value={regBirthDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRegBirthDate(val);
                      if (val && calculateAge(val) <= 5) {
                        setShowInvalidBirthdayModal(true);
                      }
                    }}
                    className="auth-input"
                    style={{ borderColor: isUnderageInProfile ? "#ef4444" : undefined }}
                  />
                  {isUnderageInProfile && (
                    <span style={{ fontSize: "0.72rem", color: "#ef4444", fontFamily: "var(--font-outfit)" }}>
                      Must be at least 6 years old.
                    </span>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="profile-contact" className="auth-label">
                    Contact <span className="auth-label-optional">(Optional)</span>
                  </label>
                  <input
                    id="profile-contact"
                    type="tel"
                    placeholder="09XX XXX XXXX"
                    value={regContact}
                    onChange={(e) => setRegContact(e.target.value)}
                    className="auth-input"
                  />
                </div>
              </div>

              {/* Camper Badge Selector */}
              <div className="auth-field">
                <div className="auth-label-row">
                  <label className="auth-label">Camper Badge</label>
                  {adminAssignedBadge && (
                    <span style={{ fontSize: "0.72rem", color: "var(--neon-yellow)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      Admin Assigned
                    </span>
                  )}
                </div>
                <CustomDropdown
                  options={availableBadgeOptions.map((r) => ({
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
                          }}
                        >
                          {r.title}
                        </span>
                      </div>
                    ),
                  }))}
                  value={regBadge}
                  onChange={(val) => {
                    if (!adminAssignedBadge) {
                      setRegBadge(val);
                    }
                  }}
                  disabled={!!adminAssignedBadge}
                />
                <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: "2px 0 0 2px", lineHeight: 1.35 }}>
                  {adminAssignedBadge ? (
                    "This role was officially assigned by an administrator and cannot be modified."
                  ) : (
                    <>
                      {regBadge === "first-timer" && "For those joining our camps or events for the very first time."}
                      {regBadge === "camp-veteran" && "For seasoned campers who have attended past Fusion Camps."}
                      {regBadge === "supporter" && "For parents, sponsors, or friends actively supporting the youth."}
                    </>
                  )}
                </p>
              </div>
            </>
          )}

          <div className="auth-footer-divider" style={{ margin: "6px 0 2px" }} />
          <p className="profile-section-title">Account &amp; Security</p>

          {/* Email Address Row */}
          <div className="auth-field">
            <div className="auth-label-row">
              <label htmlFor="profile-email" className="auth-label">
                Email Address
              </label>
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => {
                  setChangeCurrentPassword("");
                  setShowChangeEmailPwd(false);
                  setChangeNewEmail("");
                  setChangeEmailCode("");
                  setChangeEmailStep("request");
                  setChangeEmailError("");
                  setChangeEmailMessage("");
                  setShowChangeEmailModal(true);
                }}
              >
                Change email
              </button>
            </div>
            <input
              id="profile-email"
              type="email"
              value={regEmail}
              readOnly
              className="auth-input"
              style={{ opacity: 0.85, cursor: "default" }}
            />
          </div>

          {/* Password Row */}
          <div className="auth-field">
            <div className="auth-label-row">
              <label className="auth-label">Password</label>
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => {
                  setPwdModalMode("forgot");
                  setOldPassword("");
                  setShowOldPwd(false);
                  setShowNewPwd(false);
                  setShowConfirmNewPwd(false);
                  setPwdModalStep("request");
                  setPwdError("");
                  setPwdMessage("");
                  setShowPwdModal(true);
                }}
              >
                Forgot password?
              </button>
            </div>
            <button
              type="button"
              className="profile-security-row"
              onClick={() => {
                setPwdModalMode("with_old");
                setOldPassword("");
                setShowOldPwd(false);
                setShowNewPwd(false);
                setShowConfirmNewPwd(false);
                setPwdModalStep("request");
                setPwdError("");
                setPwdMessage("");
                setShowPwdModal(true);
              }}
            >
              <span style={{ letterSpacing: "2px", color: "var(--text-muted)" }}>••••••••••••</span>
              <span className="auth-link-btn" style={{ pointerEvents: "none" }}>
                Change Password
              </span>
            </button>
          </div>

          {/* Primary Save Changes CTA */}
          <button
            type="submit"
            disabled={isUpdating || isUnderageInProfile}
            className="auth-btn-primary"
            style={{ marginTop: "6px" }}
          >
            {isUpdating && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
            {isUpdating ? "Saving Changes..." : "Save Changes"}
          </button>
        </form>

        {/* Separated Danger Zone */}
        <div className="profile-danger-zone">
          <div>
            <div style={{ fontSize: "0.84rem", fontWeight: 800, color: "#ef4444", fontFamily: "var(--font-outfit)" }}>
              Danger Zone
            </div>
            <p style={{ margin: "2px 0 0", fontSize: "0.76rem", color: "var(--text-muted)", lineHeight: 1.45, fontFamily: "var(--font-outfit)" }}>
              Permanently remove your Heartist account and profile data. This action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            className="profile-btn-danger"
            onClick={() => {
              setShowDeleteModal(true);
              setDeleteCountdown(5);
              setDeleteError("");
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
            Delete Account
          </button>
        </div>
      </div>

      {/* CROPPER MODAL */}
      {cropImageSrc && (
        <div className="auth-modal-overlay" role="dialog" aria-modal="true" aria-label="Crop Profile Photo">
          <div className="auth-modal-sheet" style={{ maxWidth: "440px" }}>
            <div className="auth-modal-header">
              <div className="auth-modal-title-group">
                <h2 style={{ fontSize: "1.08rem", fontWeight: 800, color: "var(--text-main)", margin: 0 }}>
                  Crop Profile Photo
                </h2>
              </div>
              <button type="button" className="auth-modal-close" onClick={() => setCropImageSrc(null)} aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="auth-modal-body">
              <div style={{ position: "relative", width: "100%", height: "340px", background: "#18181b", borderRadius: "12px", overflow: "hidden" }}>
                <Cropper
                  image={cropImageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                />
              </div>
            </div>
            <div className="auth-modal-footer">
              <button type="button" onClick={() => setCropImageSrc(null)} className="auth-btn-secondary">
                Cancel
              </button>
              <button type="button" onClick={showCroppedImage} className="auth-btn-primary" style={{ flex: 1 }}>
                Crop &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= UNIFIED PASSWORD CHANGE / RESET (OTP) MODAL ================= */}
      {showPwdModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-pwd-modal-title"
          onClick={() => {
            setShowPwdModal(false);
            setPwdModalStep("request");
            setOldPassword("");
            setPwdError("");
            setPwdMessage("");
          }}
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
                  <h2 id="profile-pwd-modal-title" style={{ fontSize: "1.12rem", fontWeight: 800, color: "var(--text-main)", margin: 0 }}>
                    {pwdModalMode === "with_old" ? "Change Password" : "Reset Password"}
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                    {pwdModalStep === "request"
                      ? "Step 1 of 2 — Send a 6-digit verification code"
                      : "Step 2 of 2 — Enter code & set new password"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="auth-modal-close"
                aria-label="Close Password Modal"
                onClick={() => {
                  setShowPwdModal(false);
                  setPwdModalStep("request");
                  setOldPassword("");
                  setPwdError("");
                  setPwdMessage("");
                }}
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
                <div className="auth-step-bar" data-done={pwdModalStep === "verify" ? "true" : undefined} />
              </div>

              {pwdError && <p className="auth-alert auth-alert-error" style={{ marginBottom: 0 }}>{pwdError}</p>}
              {pwdMessage && <p className="auth-alert auth-alert-success" style={{ marginBottom: 0 }}>{pwdMessage}</p>}

              {pwdModalStep === "request" ? (
                <form onSubmit={handleRequestPasswordOtp} className="auth-form">
                  <div className="auth-otp-header-card">
                    <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      6-digit verification code will be sent to
                    </span>
                    <span style={{ fontSize: "0.92rem", fontWeight: 800, color: "var(--text-main)", wordBreak: "break-all" }}>
                      {regEmail || activeUser?.email}
                    </span>
                  </div>

                  {pwdModalMode === "with_old" && (
                    <div className="auth-field">
                      <div className="auth-label-row">
                        <label htmlFor="profile-old-pwd" className="auth-label">
                          Current Password
                        </label>
                        <button
                          type="button"
                          className="auth-link-btn"
                          onClick={() => {
                            setPwdModalMode("forgot");
                            setOldPassword("");
                            setPwdError("");
                          }}
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="auth-input-wrap">
                        <input
                          id="profile-old-pwd"
                          type={showOldPwd ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="Enter your current password"
                          value={oldPassword}
                          onChange={(e) => setOldPassword(e.target.value)}
                          required
                          autoFocus
                          className="auth-input auth-input-pwd"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOldPwd(!showOldPwd)}
                          className="auth-eye-btn"
                          aria-label={showOldPwd ? "Hide current password" : "Show current password"}
                        >
                          <PasswordEye show={showOldPwd} />
                        </button>
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => setShowPwdModal(false)}
                      className="auth-btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isPwdLoading || (pwdModalMode === "with_old" && !oldPassword)}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isPwdLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isPwdLoading ? "Sending Code..." : "Send 6-Digit Code"}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyAndSetNewPassword} className="auth-form">
                  <div className="auth-otp-header-card">
                    <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      6-digit verification code sent to
                    </span>
                    <span style={{ fontSize: "0.94rem", fontWeight: 800, color: "var(--text-main)", wordBreak: "break-all" }}>
                      {regEmail || activeUser?.email}
                    </span>
                    <span className="auth-timer-pill" data-expired={pwdCodeExpiry === 0 ? "true" : undefined}>
                      {pwdCodeExpiry > 0 ? `Expires in ${formatTime(pwdCodeExpiry)}` : "Code Expired"}
                    </span>
                  </div>

                  {/* Familiar 6-Box OTP Input */}
                  <div className="auth-field">
                    <label className="auth-label" style={{ textAlign: "center" }}>
                      Enter 6-Digit Code
                    </label>
                    <OtpCodeInput
                      value={pwdOtpCode}
                      onChange={setPwdOtpCode}
                      disabled={pwdCodeExpiry === 0 || isPwdLoading}
                      isExpired={pwdCodeExpiry === 0}
                      autoFocus
                      ariaLabel="Password change 6-digit OTP code"
                    />
                  </div>

                  <div className="auth-resend-bar">
                    <span style={{ fontSize: "0.79rem", color: "var(--text-muted)" }}>
                      Didn&apos;t receive the code?
                    </span>
                    <button
                      type="button"
                      disabled={pwdResendCooldown > 0 || isPwdResending}
                      onClick={handleResendPasswordOtp}
                      className="auth-link-btn"
                      style={{
                        opacity: pwdResendCooldown > 0 || isPwdResending ? 0.5 : 1,
                        cursor: pwdResendCooldown > 0 || isPwdResending ? "not-allowed" : "pointer",
                      }}
                    >
                      {isPwdResending ? "Sending..." : pwdResendCooldown > 0 ? `Resend in ${pwdResendCooldown}s` : "Resend Code"}
                    </button>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="profile-new-pwd" className="auth-label">
                      New Password
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="profile-new-pwd"
                        type={showNewPwd ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Minimum 8 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        className="auth-input auth-input-pwd"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd(!showNewPwd)}
                        className="auth-eye-btn"
                        aria-label={showNewPwd ? "Hide new password" : "Show new password"}
                      >
                        <PasswordEye show={showNewPwd} />
                      </button>
                    </div>

                    {newPassword.length > 0 && (
                      <div className="auth-pwd-criteria">
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: newPassValidation.criteria.hasMinLength ? "#16a34a" : "var(--text-muted)" }}>
                          {newPassValidation.criteria.hasMinLength ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>8+ characters</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: newPassValidation.criteria.hasUpper ? "#16a34a" : "var(--text-muted)" }}>
                          {newPassValidation.criteria.hasUpper ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Big letter (A-Z)</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: newPassValidation.criteria.hasLower ? "#16a34a" : "var(--text-muted)" }}>
                          {newPassValidation.criteria.hasLower ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Small letter (a-z)</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: newPassValidation.criteria.hasNumber ? "#16a34a" : "var(--text-muted)" }}>
                          {newPassValidation.criteria.hasNumber ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Number (0-9)</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.74rem", color: newPassValidation.criteria.hasUniqueKey ? "#16a34a" : "var(--text-muted)" }}>
                          {newPassValidation.criteria.hasUniqueKey ? <CriteriaCheck /> : <CriteriaDot />}
                          <span>Symbol (_, -, @, #)</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="auth-field">
                    <label htmlFor="profile-confirm-new-pwd" className="auth-label">
                      Confirm New Password
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="profile-confirm-new-pwd"
                        type={showConfirmNewPwd ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        required
                        className="auth-input auth-input-pwd"
                        style={{
                          borderColor:
                            confirmNewPassword && newPassword !== confirmNewPassword
                              ? "#ef4444"
                              : confirmNewPassword && newPassword === confirmNewPassword
                                ? "#16a34a"
                                : undefined,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPwd(!showConfirmNewPwd)}
                        className="auth-eye-btn"
                        aria-label={showConfirmNewPwd ? "Hide confirm password" : "Show confirm password"}
                      >
                        <PasswordEye show={showConfirmNewPwd} />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setPwdModalStep("request");
                        setPwdError("");
                        setPwdMessage("");
                      }}
                      className="auth-btn-secondary"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isPwdLoading || pwdOtpCode.length !== 6 || !newPassValidation.isValid || newPassword !== confirmNewPassword || pwdCodeExpiry === 0}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isPwdLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isPwdLoading ? "Updating..." : "Update Password"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= UNIFIED CHANGE EMAIL ADDRESS (OTP) MODAL ================= */}
      {showChangeEmailModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-email-modal-title"
          onClick={() => {
            setShowChangeEmailModal(false);
            setChangeEmailStep("request");
            setChangeEmailError("");
            setChangeEmailMessage("");
          }}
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
                  <h2 id="profile-email-modal-title" style={{ fontSize: "1.12rem", fontWeight: 800, color: "var(--text-main)", margin: 0 }}>
                    Change Email Address
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                    {changeEmailStep === "request"
                      ? "Step 1 of 2 — Confirm password & enter new email"
                      : "Step 2 of 2 — Verify 6-digit code sent to new email"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="auth-modal-close"
                aria-label="Close Change Email Modal"
                onClick={() => {
                  setShowChangeEmailModal(false);
                  setChangeEmailStep("request");
                  setChangeEmailError("");
                  setChangeEmailMessage("");
                }}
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
                <div className="auth-step-bar" data-done={changeEmailStep === "verify" ? "true" : undefined} />
              </div>

              {changeEmailError && <p className="auth-alert auth-alert-error" style={{ marginBottom: 0 }}>{changeEmailError}</p>}
              {changeEmailMessage && <p className="auth-alert auth-alert-success" style={{ marginBottom: 0 }}>{changeEmailMessage}</p>}

              {changeEmailStep === "request" ? (
                <form onSubmit={handleRequestChangeEmail} className="auth-form">
                  <div className="auth-verified-chip">
                    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <span style={{ fontSize: "0.72rem", color: "#16a34a", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                        Current Email
                      </span>
                      <span style={{ fontSize: "0.88rem", color: "var(--text-main)", fontWeight: 700, wordBreak: "break-all" }}>
                        {regEmail}
                      </span>
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="profile-change-email-pwd" className="auth-label">
                      Current Password
                    </label>
                    <div className="auth-input-wrap">
                      <input
                        id="profile-change-email-pwd"
                        type={showChangeEmailPwd ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your current password"
                        value={changeCurrentPassword}
                        onChange={(e) => setChangeCurrentPassword(e.target.value)}
                        required
                        autoFocus
                        className="auth-input auth-input-pwd"
                      />
                      <button
                        type="button"
                        onClick={() => setShowChangeEmailPwd(!showChangeEmailPwd)}
                        className="auth-eye-btn"
                        aria-label={showChangeEmailPwd ? "Hide current password" : "Show current password"}
                      >
                        <PasswordEye show={showChangeEmailPwd} />
                      </button>
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="profile-change-new-email" className="auth-label">
                      New Email Address
                    </label>
                    <input
                      id="profile-change-new-email"
                      type="email"
                      autoComplete="email"
                      placeholder="new@gmail.com"
                      value={changeNewEmail}
                      onChange={(e) => setChangeNewEmail(e.target.value)}
                      required
                      className="auth-input"
                    />
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.4 }}>
                      We&apos;ll send a 6-digit verification code to confirm this new email address.
                    </span>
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
                      disabled={isChangeEmailLoading || !changeCurrentPassword || !changeNewEmail.trim()}
                      className="auth-btn-primary"
                      style={{ flex: 1 }}
                    >
                      {isChangeEmailLoading && <span className="heartist-spinner" style={{ borderColor: "rgba(0,0,0,0.2)", borderTopColor: "#111" }} />}
                      {isChangeEmailLoading ? "Sending Code..." : "Send 6-Digit Code"}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyAndConfirmEmailChange} className="auth-form">
                  <div className="auth-otp-header-card">
                    <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                      6-digit verification code sent to
                    </span>
                    <span style={{ fontSize: "0.94rem", fontWeight: 800, color: "var(--text-main)", wordBreak: "break-all" }}>
                      {changeNewEmail}
                    </span>
                    <span className="auth-timer-pill" data-expired={changeEmailCodeExpiry === 0 ? "true" : undefined}>
                      {changeEmailCodeExpiry > 0 ? `Expires in ${formatTime(changeEmailCodeExpiry)}` : "Code Expired"}
                    </span>
                  </div>

                  {/* Familiar 6-Box OTP Input */}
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
                      {isChangeEmailResending ? "Sending..." : changeEmailResendCooldown > 0 ? `Resend in ${changeEmailResendCooldown}s` : "Resend Code"}
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setChangeEmailStep("request");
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

      {/* DELETE ACCOUNT CONFIRMATION MODAL (Calibrated for Dark & Light Mode) */}
      {showDeleteModal && (
        <div className="auth-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-acct-title">
          <div className="auth-modal-sheet" style={{ maxWidth: "430px", padding: "26px 22px", textAlign: "center", alignItems: "center" }}>
            <div style={{
              width: "54px",
              height: "54px",
              borderRadius: "14px",
              background: "rgba(239, 68, 68, 0.12)",
              border: "1px solid rgba(239, 68, 68, 0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "14px",
              color: "#ef4444",
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </div>

            <h3 id="delete-acct-title" style={{ fontSize: "1.22rem", fontWeight: 800, color: "var(--text-main)", margin: "0 0 8px" }}>
              Permanently Delete Account?
            </h3>

            <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", margin: "0 0 14px", lineHeight: 1.5 }}>
              Are you sure you want to delete your account permanently?
            </p>

            <div className="auth-alert auth-alert-error" style={{ width: "100%", textAlign: "left", marginBottom: "18px" }}>
              Once deleted, your profile data and portal access are permanently removed. This action cannot be undone.
            </div>

            {deleteError && <p className="auth-alert auth-alert-error" style={{ width: "100%" }}>{deleteError}</p>}

            <div style={{ display: "flex", gap: "10px", width: "100%" }}>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteCountdown(5);
                  setDeleteError("");
                }}
                className="auth-btn-secondary"
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteCountdown > 0 || isDeletingAccount}
                onClick={handleDeleteAccount}
                className="profile-btn-danger"
                style={{
                  flex: 1.3,
                  background: deleteCountdown > 0 || isDeletingAccount ? "rgba(239, 68, 68, 0.22)" : "#dc2626",
                  color: deleteCountdown > 0 || isDeletingAccount ? "var(--text-muted)" : "#ffffff",
                  borderColor: "#dc2626",
                  cursor: deleteCountdown > 0 || isDeletingAccount ? "not-allowed" : "pointer",
                  opacity: deleteCountdown > 0 || isDeletingAccount ? 0.65 : 1,
                }}
              >
                {isDeletingAccount && <span className="heartist-spinner" style={{ borderColor: "#fff", borderTopColor: "transparent" }} />}
                {isDeletingAccount
                  ? "Deleting..."
                  : deleteCountdown > 0
                    ? `Delete (${deleteCountdown}s)`
                    : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INVALID BIRTHDAY MODAL (Ages 0-5 Prohibited, Calibrated for Dark & Light Mode) */}
      {showInvalidBirthdayModal && (
        <div
          className="auth-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invalid-bday-title"
          onClick={() => setShowInvalidBirthdayModal(false)}
        >
          <div className="auth-modal-sheet" style={{ maxWidth: "410px", padding: "26px 22px", textAlign: "center", alignItems: "center" }} onClick={(e) => e.stopPropagation()}>
            <div style={{
              width: "54px",
              height: "54px",
              borderRadius: "50%",
              background: "rgba(239, 68, 68, 0.12)",
              border: "1px solid rgba(239, 68, 68, 0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "14px",
              color: "#ef4444",
            }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>

            <h3 id="invalid-bday-title" style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", margin: "0 0 8px" }}>
              Invalid Birthday
            </h3>

            <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", margin: "0 0 18px", lineHeight: 1.55 }}>
              Heartist Portal is exclusively for participants aged 6 years old and above. Please select a valid birth date to update your profile.
            </p>

            <button
              type="button"
              onClick={() => setShowInvalidBirthdayModal(false)}
              className="auth-btn-primary"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
