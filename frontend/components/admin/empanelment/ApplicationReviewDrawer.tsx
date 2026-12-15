"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  X,
  CheckCircle2,
  XCircle,
  FileText,
  ExternalLink,
  ShieldCheck,
  Building2,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Award,
  AlertCircle,
  Sparkles,
  Lock,
  Send,
  KeyRound,
  RotateCw,
  Clock,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Trash2,
  ShieldAlert,
  Eye,
  Download,
  ZoomIn,
  Bell,
  MessageSquarePlus,
} from "lucide-react";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import {
  DEFAULT_EMPANELMENT_FORM_CONFIG,
  FormDropdownOption,
  mergeFormConfig,
} from "@/lib/empanelmentFormConfig";

const DEFAULT_ADMIN_CATEGORIES = [
  "Civil Construction",
  "Electrical & MEP",
  "Plumbing & Sanitation",
  "Fabrication & PEB",
  "Flooring & Finishing",
  "Material Supply",
];

export interface VendorApplicationDetail {
  id: string;
  trackingId: string;
  companyName: string;
  tradeName?: string | null;
  category?: string | null;
  tier: string;
  status: string;
  currentStage: string;
  contactName: string;
  designation?: string | null;
  ownerName?: string | null;
  ownerContact?: string | null;
  phone: string;
  email: string;
  address?: string | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  gstin?: string | null;
  isGstVerified?: boolean;
  pan: string;
  aadharNo?: string | null;
  msmeUdyamNo?: string | null;
  phoneVerified?: boolean;
  entityType?: string | null;
  supplierType?: string | null;
  primaryRole?: string | null;
  experienceYears?: string | null;
  projectScale?: string | null;
  aadharFrontUrl?: string | null;
  aadharBackUrl?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  bankAccountNumber?: string | null;
  ifscCode?: string | null;
  bankIfsc?: string | null;
  establishmentYear?: string | null;
  yearsInBusiness?: number | null;
  teamSize?: string | null;
  turnoverBracket?: string | null;
  annualTurnover?: string | null;
  turnoverYear1?: string | null;
  turnoverYear2?: string | null;
  turnoverYear3?: string | null;
  largestOrderValue?: string | null;
  existingEmpanelments?: string | null;
  signatoryName?: string | null;
  workforceCount?: number | null;
  pastClients?: string | null;
  gstDocUrl?: string | null;
  gstCertificateUrl?: string | null;
  panDocUrl?: string | null;
  panCardUrl?: string | null;
  chequeDocUrl?: string | null;
  bankChequeUrl?: string | null;
  msmeDocUrl?: string | null;
  pastWorkDocUrl?: string | null;
  workExperienceDocUrl?: string | null;
  passportPhotoUrl?: string | null;
  signatureUrl?: string | null;
  skillsDetails?: string | null;
  specialization?: string | null;
  subcategories?: Array<{
    id: string;
    subcategoryId: string;
    subcategory?: {
      id: string;
      name: string;
      nameHindi?: string | null;
      slug?: string;
    };
  }>;
  eligibilityScore?: number | null;
  adminRemarks?: string | null;
  ceoSigned?: boolean;
  ceoSignedDate?: string | null;
  createdAt: string;
  approvedAt?: string | null;
}

interface ApplicationReviewDrawerProps {
  application: VendorApplicationDetail | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdated: (updated: VendorApplicationDetail) => void;
}

export default function ApplicationReviewDrawer({
  application,
  isOpen,
  onClose,
  onStatusUpdated,
}: ApplicationReviewDrawerProps) {
  const [activeTab, setActiveTab] = useState<"review" | "emails" | "activity" | "notifications">("review");
  // --- Notification state ---
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifType, setNotifType] = useState("GENERAL");
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifSuccess, setNotifSuccess] = useState("");
  const [sentNotifications, setSentNotifications] = useState<any[]>([]);
  const [loadingSentNotifs, setLoadingSentNotifs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tier, setTier] = useState("CLASS_C");
  const [category, setCategory] = useState<string>("");
  const [masterCategories, setMasterCategories] = useState<string[]>(DEFAULT_ADMIN_CATEGORIES);
  const [masterCategoryObjects, setMasterCategoryObjects] = useState<
    Array<{ id: string; name: string; subcategories?: Array<{ id: string; name: string; nameHindi?: string | null }> }>
  >([]);
  const [selectedSubcategoryIds, setSelectedSubcategoryIds] = useState<string[]>([]);
  const [createNewCategoryMode, setCreateNewCategoryMode] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryHindi, setNewCategoryHindi] = useState("");
  const [newCategoryAudience, setNewCategoryAudience] = useState<"ALL" | "CONTRACTOR" | "SUPPLIER">("ALL");
  const [supplierTypeEdit, setSupplierTypeEdit] = useState("");
  const [supplierTypeOptions, setSupplierTypeOptions] = useState<FormDropdownOption[]>(
    DEFAULT_EMPANELMENT_FORM_CONFIG.supplierTypes
  );
  const [score, setScore] = useState(85);

  const loadMasterCategories = useCallback(async () => {
    try {
      let res = await fetch("/api/empanelment/admin/categories", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        res = await fetch("/api/empanelment/categories", { cache: "no-store" });
      }
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.categories)) {
          const activeCats = json.categories.filter((c: any) => c.isActive !== false);
          const names = activeCats.map((c: any) => c.name).filter(Boolean);
          if (names.length > 0) {
            setMasterCategories(Array.from(new Set(names)));
            setMasterCategoryObjects(activeCats);
          }
        }
      }
      let cfgRes = await fetch("/api/empanelment/admin/form-config", {
        credentials: "include",
        cache: "no-store",
      }).catch(() => null);
      if (!cfgRes || !cfgRes.ok) {
        cfgRes = await fetch("/api/empanelment/form-config", { cache: "no-store" }).catch(() => null);
      }
      if (cfgRes && cfgRes.ok) {
        const cfgJson = await cfgRes.json();
        if (cfgJson.success && cfgJson.config) {
          const merged = mergeFormConfig(cfgJson.config);
          setSupplierTypeOptions(merged.supplierTypes);
        }
      }
    } catch (_e) {}
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadMasterCategories();
    }
  }, [isOpen, loadMasterCategories]);
  const [remarks, setRemarks] = useState("");
  const [ceoSigned, setCeoSigned] = useState(false);
  const [error, setError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Email sending modal
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState("CUSTOM");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailModalSuccess, setEmailModalSuccess] = useState("");
  const [emailModalError, setEmailModalError] = useState("");
  const [mailboxes, setMailboxes] = useState<
    Array<{ id: string; name: string; email: string; aliases?: string[]; brandName?: string }>
  >([]);
  const [selectedMailboxId, setSelectedMailboxId] = useState("");
  const [selectedSenderEmail, setSelectedSenderEmail] = useState("");
  const [loadingMailContext, setLoadingMailContext] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiError, setAiError] = useState("");

  // Portal invite state
  const [inviting, setInviting] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // In-Drawer Document Previewer Lightbox State
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    type: "image" | "pdf";
  } | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!previewDoc || previewDoc.type !== "pdf") {
      setPdfBlobUrl(null);
      return;
    }
    if (!previewDoc.url.startsWith("data:application/pdf")) {
      setPdfBlobUrl(previewDoc.url);
      return;
    }
    let objectUrl: string | null = null;
    try {
      const base64Marker = ";base64,";
      const idx = previewDoc.url.indexOf(base64Marker);
      if (idx !== -1) {
        const base64 = previewDoc.url.slice(idx + base64Marker.length);
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "application/pdf" });
        objectUrl = URL.createObjectURL(blob);
        setPdfBlobUrl(objectUrl);
      } else {
        setPdfBlobUrl(previewDoc.url);
      }
    } catch {
      setPdfBlobUrl(previewDoc.url);
    }
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewDoc]);

  useEffect(() => {
    if (!previewDoc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewDoc(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewDoc]);

  // Contractor Account Suspension State
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspending, setSuspending] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [drawerDeleteError, setDrawerDeleteError] = useState("");

  // Email & Activity logs
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);

  useEffect(() => {
    if (application) {
      const normalizedTier = (application.tier || "CLASS_C").replace(/^TIER_/, "CLASS_");
      setTier(normalizedTier);
      setCategory(application.category || "");
      setSelectedSubcategoryIds(
        Array.isArray(application.subcategories)
          ? application.subcategories
              .map((s) => s.subcategoryId || s.subcategory?.id || "")
              .filter(Boolean)
          : []
      );
      setCreateNewCategoryMode(false);
      setNewCategoryName(
        !application.category && (application.primaryRole || application.skillsDetails)
          ? (application.primaryRole || application.skillsDetails || "").trim()
          : ""
      );
      setNewCategoryHindi("");
      setNewCategoryAudience(application.entityType === "SUPPLIER" ? "SUPPLIER" : "ALL");
      setSupplierTypeEdit(application.supplierType || application.specialization || "");
      setScore(application.eligibilityScore || 85);
      setRemarks(application.adminRemarks || "");
      setCeoSigned(application.ceoSigned || false);
      setError("");
      setActionSuccess("");
      setInviteSuccess("");
      setPreviewDoc(null);
      setActiveTab("review");
      loadLogs(application.id);
      loadSentNotifications(application.id);
    }
  }, [application]);

  const loadLogs = async (appId: string) => {
    setLoadingLogs(true);
    try {
      const [emailsRes, activityRes] = await Promise.all([
        fetch(`/api/empanelment/admin/applications/${appId}/emails`, { credentials: "include" }),
        fetch(`/api/empanelment/admin/applications/${appId}/activity`, { credentials: "include" }),
      ]);

      if (emailsRes.ok) {
        const json = await emailsRes.json();
        const logs = json.logs || json.data;
        if (json.success && Array.isArray(logs)) setEmailLogs(logs);
      }
      if (activityRes.ok) {
        const json = await activityRes.json();
        const logs = json.logs || json.data;
        if (json.success && Array.isArray(logs)) setActivityLogs(logs);
      }
    } catch (_e) {
    } finally {
      setLoadingLogs(false);
    }
  };

  const loadSentNotifications = async (appId: string) => {
    setLoadingSentNotifs(true);
    try {
      const res = await fetch(`/api/empanelment/admin/applications/${appId}/notifications`, { credentials: "include" });
      const json = await res.json();
      if (json.success) setSentNotifications(json.notifications || []);
    } catch (_e) {
    } finally {
      setLoadingSentNotifs(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notifTitle.trim() || !notifMessage.trim() || !application) return;
    setSendingNotif(true);
    try {
      const res = await fetch(`/api/empanelment/admin/applications/${application.id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: notifTitle.trim(), message: notifMessage.trim(), type: notifType }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to send notification");
      setNotifSuccess("✅ Notification sent to vendor portal!");
      setNotifTitle("");
      setNotifMessage("");
      setNotifType("GENERAL");
      setTimeout(() => setNotifSuccess(""), 4000);
      loadSentNotifications(application.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSendingNotif(false);
    }
  };

  useEffect(() => {
    if (!isEmailModalOpen) return;
    setLoadingMailContext(true);
    fetch("/api/mail/context?triggerKey=vendor_kyc_approvals&brand=empanelment", {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          setMailboxes(json.data.mailboxes || []);
          if (json.data.defaultMailbox?.id) {
            setSelectedMailboxId(json.data.defaultMailbox.id);
            setSelectedSenderEmail(json.data.defaultMailbox.email || "");
          } else if (json.data.mailboxes?.length > 0) {
            setSelectedMailboxId(json.data.mailboxes[0].id);
            setSelectedSenderEmail(json.data.mailboxes[0].email || "");
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingMailContext(false));
  }, [isEmailModalOpen]);

  if (!isOpen || !application) return null;

  const handleUpdate = async (newStatus: string) => {
    const effectiveCategory = createNewCategoryMode ? newCategoryName.trim() : category.trim();
    if ((newStatus === "APPROVED" || ceoSigned) && !effectiveCategory) {
      setError(
        createNewCategoryMode
          ? "Please enter the new Master Category name before approving."
          : "Cannot approve application without assigning an approved trade category."
      );
      return;
    }

    setSaving(true);
    setError("");
    setActionSuccess("");

    try {
      const res = await fetch(`/api/empanelment/admin/applications/${application.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: newStatus,
          tier,
          category: effectiveCategory || null,
          createNewCategory: createNewCategoryMode && Boolean(effectiveCategory),
          newCategoryHindi:
            createNewCategoryMode && newCategoryHindi.trim() ? newCategoryHindi.trim() : undefined,
          newCategoryAudience: createNewCategoryMode ? newCategoryAudience : undefined,
          subcategoryIds: createNewCategoryMode ? [] : selectedSubcategoryIds,
          supplierType:
            application.entityType === "SUPPLIER"
              ? supplierTypeEdit.trim() || null
              : undefined,
          eligibilityScore: score,
          adminRemarks: remarks,
          ceoSigned: newStatus === "APPROVED" ? ceoSigned : undefined,
          currentStage:
            newStatus === "APPROVED"
              ? "Empanelled Partner — Active"
              : newStatus === "REJECTED"
              ? "Application Rejected"
              : newStatus === "DOCS_REQUESTED"
              ? "Awaiting Vendor Clarification"
              : "KYC Under Active Review",
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update application status");
      }

      if (json.createdCategory) {
        await loadMasterCategories();
      }

      if (newStatus === "APPROVED") {
        setActionSuccess(
          json.createdCategory
            ? `Application APPROVED & new category "${json.createdCategory.name}" added to Master Categories!`
            : "Application APPROVED! Official setup email dispatched to vendor."
        );
      } else {
        setActionSuccess(`Application marked as ${newStatus}`);
      }
      onStatusUpdated(json.application || {
        ...application,
        status: newStatus,
        tier,
        category: effectiveCategory || null,
        adminRemarks: remarks,
        eligibilityScore: score,
        ceoSigned,
      });
      loadLogs(application.id);
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || "Failed to submit update");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteApplication = () => {
    if (!application) return;
    setIsDeleteModalOpen(true);
    setDrawerDeleteError("");
  };

  const handleConfirmDeleteApplication = async () => {
    if (!application) return;
    setDeleting(true);
    setDrawerDeleteError("");

    try {
      const res = await fetch(`/api/empanelment/admin/applications/${application.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to delete application lead");
      }

      setIsDeleteModalOpen(false);
      onClose();
      onStatusUpdated({ ...application, status: "DELETED" });
    } catch (err: any) {
      setDrawerDeleteError(err.message || "Failed to delete application");
    } finally {
      setDeleting(false);
    }
  };

  const handleSuspendContractor = async () => {
    if (!application) return;
    setSuspending(true);
    setError("");
    try {
      const res = await fetch(`/api/empanelment/admin/applications/${application.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: "SUSPENDED",
          currentStage: "Account Suspended by Administration",
          adminRemarks: suspendReason.trim()
            ? `${remarks ? remarks + "\n\n" : ""}[SUSPENSION REASON]: ${suspendReason.trim()}`
            : remarks,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to suspend contractor");
      }

      setIsSuspendModalOpen(false);
      setSuspendReason("");
      setActionSuccess("Contractor account has been SUSPENDED.");
      onStatusUpdated(json.application || {
        ...application,
        status: "SUSPENDED",
        currentStage: "Account Suspended by Administration",
      });
      loadLogs(application.id);
    } catch (err: any) {
      setError(err.message || "Failed to suspend contractor");
    } finally {
      setSuspending(false);
    }
  };

  const handleInviteToPortal = async () => {
    setInviting(true);
    setInviteSuccess("");
    setError("");

    try {
      const res = await fetch(`/api/empanelment/admin/accounts/invite/${application.id}`, {
        method: "POST",
        credentials: "include",
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to issue portal invitation");
      }

      const link =
        json.data?.activationUrl ||
        `${window.location.origin}/empanelment/activate?token=${json.data?.token || json.activationToken}`;
      setInviteSuccess(link);
      loadLogs(application.id);
    } catch (err: any) {
      setError(err.message || "Failed to generate portal invitation");
    } finally {
      setInviting(false);
    }
  };

  const handleSendManualEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailSubject.trim() || !emailBody.trim()) {
      setEmailModalError("Subject and message body are required.");
      return;
    }

    setSendingEmail(true);
    setEmailModalError("");
    setEmailModalSuccess("");

    try {
      const res = await fetch(`/api/empanelment/admin/applications/${application.id}/send-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          subject: emailSubject.trim(),
          htmlBody: emailBody.trim(),
          template: emailTemplate,
          mailboxId: selectedMailboxId || undefined,
          senderEmail: selectedSenderEmail || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to dispatch email");
      }

      setEmailModalSuccess("Email logged and dispatched via HiPRO Automail engine!");
      loadLogs(application.id);
      setTimeout(() => {
        setIsEmailModalOpen(false);
        setEmailSubject("");
        setEmailBody("");
        setAiPrompt("");
        setAiError("");
      }, 1500);
    } catch (err: any) {
      setEmailModalError(err.message || "Failed to send email");
    } finally {
      setSendingEmail(false);
    }
  };

  const senderOptions = mailboxes.flatMap((mb) => {
    const label = mb.brandName || mb.name;
    const primary = [{ mailboxId: mb.id, email: mb.email, label, isAlias: false }];
    const aliasItems = (mb.aliases || [])
      .filter((alias) => alias && alias.toLowerCase() !== mb.email.toLowerCase())
      .map((alias) => ({ mailboxId: mb.id, email: alias, label, isAlias: true }));
    return [...primary, ...aliasItems];
  });

  const activeSenderEmail =
    selectedSenderEmail || mailboxes[0]?.email || "empanel@hindustanprojects.in";

  const handleAiDraftEmail = async () => {
    if (!application) return;
    const promptToUse =
      aiPrompt.trim() ||
      `Write a professional vendor empanelment update to ${application.contactName} (${application.companyName}, Tracking ID ${application.trackingId}).`;
    setAiDrafting(true);
    setAiError("");
    try {
      const res = await fetch("/api/automail/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          prompt: promptToUse,
          mode: "reply",
          brand: "empanelment",
          incomingSubject: emailSubject || undefined,
          recipientName: application.contactName,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to generate AI draft");
      }
      if (json.subject) setEmailSubject(json.subject);
      if (json.bodyText) setEmailBody(json.bodyText);
    } catch (err: any) {
      setAiError(err.message || "AI drafting failed");
    } finally {
      setAiDrafting(false);
    }
  };

  const handleRetryEmail = async (logId: string) => {
    setRetryingLogId(logId);
    try {
      const res = await fetch(`/api/empanelment/admin/emails/${logId}/retry`, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (json.success) {
        loadLogs(application.id);
      }
    } catch (_e) {
    } finally {
      setRetryingLogId(null);
    }
  };

  const isPdfDoc = (url?: string | null) => {
    if (!url) return false;
    return url.startsWith("data:application/pdf") || url.toLowerCase().includes(".pdf");
  };

  const handleOpenPreview = (title: string, url?: string | null) => {
    if (!url) return;
    setPreviewDoc({
      title,
      url,
      type: isPdfDoc(url) ? "pdf" : "image",
    });
  };

  const appAny = application as any;
  const docs = [
    {
      label: "Aadhaar Card (Front)",
      url: appAny.aadharFrontUrl,
      required: false,
      category: "Statutory Identity",
    },
    {
      label: "Aadhaar Card (Back)",
      url: appAny.aadharBackUrl,
      required: false,
      category: "Statutory Identity",
    },
    {
      label: "PAN Card Document",
      url: appAny.panCardUrl || application.panDocUrl,
      required: Boolean(application.pan && application.pan !== "NOT_PROVIDED"),
      category: "Tax Identification",
    },
    {
      label: "GST Certificate",
      url: appAny.gstCertificateUrl || application.gstDocUrl,
      required: Boolean(application.gstin),
      category: "Business Registration",
    },
    {
      label: "Cancelled Cheque / Bank Passbook",
      url: appAny.bankChequeUrl || application.chequeDocUrl,
      required: false,
      category: "Financial / Banking",
    },
    {
      label: "Work Experience / Past Order Proof",
      url: appAny.workExperienceDocUrl || application.pastWorkDocUrl,
      required: false,
      category: "Capacity Assessment",
    },
    {
      label: "MSME / Udyam Certificate",
      url: appAny.msmeDocUrl || appAny.msmeCertificateUrl,
      required: false,
      category: "Enterprise Status",
    },
    {
      label: "Passport-Size Photo (Smart Card)",
      url: appAny.passportPhotoUrl,
      required: false,
      category: "PVC ID Photo",
    },
    {
      label: "Digital Signature / Seal",
      url: appAny.signatureUrl,
      required: false,
      category: "Legal Authorization",
    },
  ];

  const customApplicantText =
    !application.category && (appAny.primaryRole || appAny.skillsDetails)
      ? String(appAny.primaryRole || appAny.skillsDetails || "").trim()
      : "";
  const activeCatObj = masterCategoryObjects.find((c) => c.name === category);
  const availableSubcategories = activeCatObj?.subcategories || [];

  const drawerMarkup = (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-800 border border-amber-500/20 flex items-center justify-center font-bold text-sm shadow-2xs shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 leading-tight break-words">
                  {application.companyName}
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                  {application.trackingId}
                </span>
                {appAny.entityType === "SUPPLIER" && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                    Supplier{appAny.supplierType ? ` • ${appAny.supplierType}` : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {category || application.category || (customApplicantText ? `Other: ${customApplicantText}` : "Pending Classification")} • Submitted{" "}
                {application.createdAt && !isNaN(new Date(application.createdAt).getTime())
                  ? new Date(application.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "Recently"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              onClick={() => setIsEmailModalOpen(true)}
              className="px-3.5 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all active:scale-[0.98] shrink-0"
            >
              <Send className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Email Vendor</span>
            </button>

            <button
              onClick={onClose}
              aria-label="Close drawer"
              className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="px-4 sm:px-6 py-2 border-b border-slate-100 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            onClick={() => setActiveTab("review")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === "review"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Review &amp; KYC
          </button>
          <button
            onClick={() => setActiveTab("emails")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "emails"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Automail History</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-100 text-[#dc2626] font-bold">
              {emailLogs.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("activity")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "activity"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>Activity Audit</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700 font-bold">
              {activityLogs.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("notifications")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "notifications"
                ? "bg-indigo-600 text-white shadow-2xs"
                : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
            }`}
          >
            <Bell className="w-3 h-3 shrink-0" />
            <span>Send Notice</span>
            {sentNotifications.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-100 text-indigo-700 font-bold">
                {sentNotifications.length}
              </span>
            )}
          </button>
        </div>

        {/* Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {actionSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 1: REVIEW & KYC */}
          {/* ========================================================== */}
          {activeTab === "review" && (
            <div className="space-y-6">
              {/* Status Ribbon & Invite Button */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-50 to-amber-50/40 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Current Workflow Stage
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {application.currentStage || application.status}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      application.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : application.status === "REJECTED"
                        ? "bg-red-100 text-red-800 border border-red-200"
                        : application.status === "SUSPENDED"
                        ? "bg-zinc-800 text-white border border-zinc-900"
                        : application.status === "DOCS_REQUESTED"
                        ? "bg-purple-100 text-purple-800 border border-purple-200"
                        : "bg-amber-100 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {application.status}
                  </span>
                  <button
                    onClick={handleInviteToPortal}
                    disabled={inviting}
                    title="Resend 1-click password setup link to vendor's email"
                    className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-2xs disabled:opacity-50"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{inviting ? "Sending..." : "Resend Setup Link"}</span>
                  </button>
                </div>
              </div>

              {/* Suspension Warning Alert */}
              {application.status === "SUSPENDED" && (
                <div className="p-4 rounded-2xl bg-zinc-900 text-white border border-zinc-800 flex items-start gap-3 shadow-sm">
                  <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-xs uppercase tracking-wider text-amber-400">
                        Contractor Account Suspended
                      </p>
                      <button
                        onClick={() => handleUpdate("APPROVED")}
                        disabled={saving}
                        className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs"
                      >
                        Re-activate
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-300">
                      This contractor is currently suspended. Portal tender bidding and site gate pass generation are blocked.
                    </p>
                  </div>
                </div>
              )}

              {inviteSuccess && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                  <p className="font-bold text-xs">Direct Portal Password Setup Link:</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={inviteSuccess}
                      className="flex-1 bg-white border border-amber-200 px-3 py-1.5 rounded-lg text-xs font-mono"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(inviteSuccess);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold text-xs flex items-center gap-1"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Trade Classification & Specialized Subcategories */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-start sm:items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                  <span>Trade Category &amp; Specialized Scope</span>
                </h3>
                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Primary Trade:</span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-900 border border-amber-500/30">
                      {category || application.category || (customApplicantText ? `Other: ${customApplicantText}` : "Unclassified (Pending Review)")}
                    </span>
                    {application.tier && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-200 text-slate-800 border border-slate-300">
                        {application.tier.replace(/^TIER_/, "CLASS_").replace("_", " ")}
                      </span>
                    )}
                  </div>

                  {customApplicantText && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] space-y-1">
                      <p className="font-bold text-amber-900">
                        Applicant selected &quot;Other&quot; and specified:
                      </p>
                      <p className="font-semibold text-slate-900 text-xs">
                        &ldquo;{customApplicantText}&rdquo;
                      </p>
                      <p className="text-[10.5px] text-amber-800">
                        Assign an existing Master Category below OR promote this as a new Master Category before approving.
                      </p>
                    </div>
                  )}

                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">
                      Selected Specializations &amp; Subcategories:
                    </span>
                    {application.subcategories && application.subcategories.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {application.subcategories.map((sub, idx) => (
                          <span
                            key={sub.id || idx}
                            className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-white text-slate-800 border border-slate-200 shadow-2xs flex items-center gap-1.5"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>{sub.subcategory?.name || sub.subcategoryId}</span>
                            {sub.subcategory?.nameHindi && (
                              <span className="text-[9.5px] text-slate-400">({sub.subcategory.nameHindi})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 italic text-[11px]">
                        {appAny.skillsDetails || appAny.specialization || "General Trade execution without subcategory filter."}
                      </p>
                    )}
                  </div>

                  {(appAny.skillsDetails || appAny.specialization || appAny.supplierType || appAny.primaryRole || appAny.teamSize) && (
                    <div className="pt-2 border-t border-slate-200/60 grid grid-cols-2 gap-2 text-[11px]">
                      {(appAny.supplierType || appAny.entityType === "SUPPLIER") && (
                        <div>
                          <span className="text-[9.5px] font-bold uppercase text-slate-400 block">Supplier Type:</span>
                          <span className="font-semibold text-indigo-800">
                            {appAny.supplierType || appAny.specialization || "Material / Equipment Supplier"}
                          </span>
                        </div>
                      )}
                      {appAny.primaryRole && (
                        <div>
                          <span className="text-[9.5px] font-bold uppercase text-slate-400 block">
                            {appAny.entityType === "SUPPLIER" ? "Supply Role:" : "Custom Work Role:"}
                          </span>
                          <span className="font-semibold text-slate-800">{appAny.primaryRole}</span>
                        </div>
                      )}
                      {appAny.specialization && appAny.entityType !== "SUPPLIER" && (
                        <div>
                          <span className="text-[9.5px] font-bold uppercase text-slate-400 block">Specialization:</span>
                          <span className="font-semibold text-slate-800">{appAny.specialization}</span>
                        </div>
                      )}
                      {appAny.teamSize && (
                        <div>
                          <span className="text-[9.5px] font-bold uppercase text-slate-400 block">Crew / Team Size:</span>
                          <span className="font-semibold text-slate-800">{appAny.teamSize} personnel</span>
                        </div>
                      )}
                      {appAny.skillsDetails && (
                        <div className="col-span-2">
                          <span className="text-[9.5px] font-bold uppercase text-slate-400 block">
                            {appAny.entityType === "SUPPLIER" ? "Supplied Materials / Brands:" : "Key Machinery & Skills:"}
                          </span>
                          <span className="text-slate-700">{appAny.skillsDetails}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Enterprise Profile & Ownership Dossier */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-start sm:items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5 sm:mt-0" />
                  <span>Enterprise Profile &amp; Contact Dossier</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70 text-xs">
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Legal Firm / Contractor Name</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{application.companyName}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Entity Type</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {appAny.entityType === "INDIVIDUAL_WORKER"
                        ? "Individual / Sole Worker"
                        : appAny.entityType === "RUN_SMALL_TEAM"
                        ? "Contractor with Team"
                        : appAny.entityType === "OWN_BUSINESS"
                        ? "Registered Firm"
                        : appAny.entityType === "SUPPLIER"
                        ? `Material / Equipment Supplier${appAny.supplierType ? ` (${appAny.supplierType})` : ""}`
                        : appAny.entityType === "PROPRIETORSHIP"
                        ? "Proprietorship Firm"
                        : appAny.entityType === "PARTNERSHIP"
                        ? "Partnership Firm"
                        : appAny.entityType === "PRIVATE_LIMITED"
                        ? "Private Limited Company"
                        : appAny.entityType || "Proprietorship"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Establishment Year</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{application.establishmentYear || "—"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Contact Person</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {application.contactName} {appAny.designation ? `(${appAny.designation})` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Mobile Phone</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <a href={`tel:${application.phone}`} className="font-semibold text-blue-600 hover:underline">
                        {application.phone}
                      </a>
                      {appAny.phoneVerified && (
                        <span className="text-[9.5px] font-mono text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200 font-bold">
                          OTP ✓
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Official Email</p>
                    <a href={`mailto:${application.email}`} className="font-semibold text-blue-600 hover:underline mt-0.5 block truncate">
                      {application.email}
                    </a>
                  </div>
                  {appAny.ownerName && (
                    <div>
                      <p className="text-slate-400 text-[10px] uppercase font-semibold">Proprietor / Owner</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{appAny.ownerName}</p>
                    </div>
                  )}
                  {appAny.experienceYears && (
                    <div>
                      <p className="text-slate-400 text-[10px] uppercase font-semibold">Industry Experience</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{appAny.experienceYears} Years</p>
                    </div>
                  )}
                  {appAny.projectScale && (
                    <div>
                      <p className="text-slate-400 text-[10px] uppercase font-semibold">Project Scale</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{appAny.projectScale}</p>
                    </div>
                  )}
                  <div className="col-span-2 sm:col-span-3">
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Registered Office Address</p>
                    <p className="font-medium text-slate-700 mt-0.5">
                      {application.address || "—"}, {application.city || "—"}{appAny.district ? `, ${appAny.district}` : ""}, {application.state || "—"} ({application.pincode || "—"})
                    </p>
                  </div>
                </div>
              </div>

              {/* Statutory Tax & Bank Registry */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-start sm:items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5 sm:mt-0" />
                  <span>Statutory Tax &amp; Banking Registry</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70 text-xs">
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">GSTIN</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono font-bold text-slate-900">{application.gstin || "NOT PROVIDED"}</span>
                      {appAny.isGstVerified && (
                        <span className="text-[9px] font-mono text-emerald-700 bg-emerald-50 px-1 rounded border border-emerald-200 font-bold">
                          Govt ✓
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">PAN Card</p>
                    <p className="font-mono font-bold text-slate-900 mt-0.5">{application.pan}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Aadhaar ID</p>
                    <p className="font-mono text-slate-800 mt-0.5">
                      {appAny.aadharNo ? `•••• •••• ${appAny.aadharNo.slice(-4)}` : "Uploaded Document"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">MSME / Udyam No</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">{appAny.msmeUdyamNo || "—"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Annual Turnover</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {application.turnoverBracket || application.annualTurnover || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Largest Single Order</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{appAny.largestOrderValue || "—"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Bank Name</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{application.bankName || "—"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">Account Number</p>
                    <p className="font-mono text-slate-900 mt-0.5">
                      {application.accountNumber || application.bankAccountNumber || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[10px] uppercase font-semibold">IFSC Code</p>
                    <p className="font-mono font-bold text-slate-900 mt-0.5">
                      {application.ifscCode || application.bankIfsc || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Uploaded KYC Documents with In-Drawer Lightbox & Download */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-start sm:items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                    <span>KYC Document Vault &amp; Verification</span>
                  </h3>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {docs.filter((d) => Boolean(d.url)).length} of {docs.length} Attached
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {docs.map((doc, idx) => {
                    const isPdf = isPdfDoc(doc.url);
                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl bg-white border border-slate-200/90 hover:border-amber-300 transition-all flex flex-col justify-between gap-2.5 shadow-2xs"
                      >
                        <div className="flex items-start gap-2.5">
                          {/* Mini Thumbnail or PDF Icon */}
                          {doc.url ? (
                            isPdf ? (
                              <button
                                type="button"
                                onClick={() => handleOpenPreview(doc.label, doc.url)}
                                title="Click to preview PDF"
                                className="w-10 h-10 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex flex-col items-center justify-center font-bold text-[9px] shrink-0 hover:bg-rose-100 transition-colors cursor-pointer"
                              >
                                <span>PDF</span>
                                <Eye className="w-2.5 h-2.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenPreview(doc.label, doc.url)}
                                title="Click to view image"
                                className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 shrink-0 hover:opacity-85 transition-opacity cursor-pointer"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={doc.url}
                                  alt={doc.label}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            )
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block">
                              {doc.category}
                            </span>
                            <p className="font-semibold text-slate-900 text-xs truncate" title={doc.label}>
                              {doc.label}
                            </p>
                            <div className="mt-1">
                              {doc.url ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                  <Check className="w-2.5 h-2.5" /> Attached &amp; Available
                                </span>
                              ) : doc.required ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                  Upload Later (Deferred)
                                </span>
                              ) : (
                                <span className="text-[10px] font-medium text-slate-400">
                                  Optional (Not Provided)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Document Actions */}
                        {doc.url && (
                          <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => handleOpenPreview(doc.label, doc.url)}
                              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] inline-flex items-center gap-1 border border-amber-200/80 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3 h-3 text-amber-700" />
                              <span>Preview</span>
                            </button>
                            <a
                              href={doc.url}
                              download={`${application.trackingId}_${doc.label.replace(/\s+/g, "_")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] inline-flex items-center gap-1 border border-slate-200 transition-colors"
                            >
                              <Download className="w-3 h-3 text-slate-500" />
                              <span>Download</span>
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Assessment & Tier Assignment */}
              <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-start sm:items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                    <span>KYC Assessment &amp; Capacity Tier</span>
                  </h3>
                  {customApplicantText && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !createNewCategoryMode;
                        setCreateNewCategoryMode(next);
                        if (next && !newCategoryName.trim()) {
                          setNewCategoryName(customApplicantText);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        createNewCategoryMode
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-300"
                      }`}
                    >
                      {createNewCategoryMode
                        ? "← Select Existing Category Instead"
                        : "+ Create New Master Category from 'Other'"}
                    </button>
                  )}
                </div>

                {createNewCategoryMode ? (
                  <div className="p-3.5 rounded-xl bg-white border border-amber-300 space-y-3">
                    <p className="text-[11px] font-semibold text-amber-900">
                      Create &amp; assign a new Master Trade Category in Category Studio, then approve immediately:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                          New Category Name (English) *
                        </label>
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="e.g. Borewell & Drilling"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                          Hindi Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={newCategoryHindi}
                          onChange={(e) => setNewCategoryHindi(e.target.value)}
                          placeholder="e.g. बोरवेल एवं ड्रिलिंग"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                        Category Form Audience
                      </label>
                      <select
                        value={newCategoryAudience}
                        onChange={(e) => setNewCategoryAudience(e.target.value as any)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      >
                        <option value="ALL">Both Contractors &amp; Suppliers</option>
                        <option value="SUPPLIER">Material &amp; Equipment Suppliers Only</option>
                        <option value="CONTRACTOR">Contractors &amp; Workers Only</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                        Trade Category (व्यापार श्रेणी) *
                      </label>
                      <select
                        value={category}
                        onChange={(e) => {
                          setCategory(e.target.value);
                          setSelectedSubcategoryIds([]);
                        }}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      >
                        <option value="">— Select Category (Required to Approve) —</option>
                        {category && !masterCategories.includes(category) && (
                          <option value={category}>{category} (Applicant Specified)</option>
                        )}
                        {masterCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                        Assign Vendor Tier
                      </label>
                      <select
                        value={tier}
                        onChange={(e) => setTier(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      >
                        <option value="CLASS_A">Class A — Turnkey / Unlimited (&gt; ₹2 Cr)</option>
                        <option value="CLASS_B">Class B — Major Contracts (₹50 Lakh – ₹2 Cr)</option>
                        <option value="CLASS_C">Class C — Specialized &amp; Trade Works (₹10 Lakh – ₹50 Lakh)</option>
                        <option value="CLASS_D">Class D — Local &amp; Site Supply (&lt; ₹10 Lakh)</option>
                      </select>
                    </div>
                  </div>
                )}

                {createNewCategoryMode && (
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Assign Vendor Tier
                    </label>
                    <select
                      value={tier}
                      onChange={(e) => setTier(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    >
                      <option value="CLASS_A">Class A — Turnkey / Unlimited (&gt; ₹2 Cr)</option>
                      <option value="CLASS_B">Class B — Major Contracts (₹50 Lakh – ₹2 Cr)</option>
                      <option value="CLASS_C">Class C — Specialized &amp; Trade Works (₹10 Lakh – ₹50 Lakh)</option>
                      <option value="CLASS_D">Class D — Local &amp; Site Supply (&lt; ₹10 Lakh)</option>
                    </select>
                  </div>
                )}

                {!createNewCategoryMode && availableSubcategories.length > 0 && (
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1.5">
                      Assign / Verify Subcategories (Optional)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {availableSubcategories.map((sub) => {
                        const checked = selectedSubcategoryIds.includes(sub.id);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() =>
                              setSelectedSubcategoryIds((prev) =>
                                prev.includes(sub.id)
                                  ? prev.filter((id) => id !== sub.id)
                                  : [...prev, sub.id]
                              )
                            }
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                              checked
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                            }`}
                          >
                            {checked ? "✓ " : ""}{sub.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {appAny.entityType === "SUPPLIER" && (
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Supplier Type (सप्लायर प्रकार)
                    </label>
                    <input
                      type="text"
                      list="admin-drawer-supplier-types"
                      value={supplierTypeEdit}
                      onChange={(e) => setSupplierTypeEdit(e.target.value)}
                      placeholder="e.g. Authorized Dealer / Distributor, Manufacturer, Wholesaler"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                    />
                    <datalist id="admin-drawer-supplier-types">
                      {supplierTypeOptions.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.en}
                        </option>
                      ))}
                    </datalist>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                    Eligibility Score (0 – 100)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={score}
                      onChange={(e) => setScore(parseInt(e.target.value, 10))}
                      className="w-full accent-amber-600"
                    />
                    <span className="w-10 text-right font-mono font-bold text-slate-800">{score}%</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                    Admin Evaluation Notes / Clarification Message
                  </label>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Write internal KYC remarks or instructions to vendor..."
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>

                <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ceoSigned}
                    onChange={(e) => setCeoSigned(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 border-slate-300 focus:ring-amber-500"
                  />
                  <span className="text-xs text-slate-700 font-semibold">
                    Attach CEO Digital Seal & Signature on Official Certificate
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 2: EMAILS LOG */}
          {/* ========================================================== */}
          {activeTab === "emails" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-xs text-slate-900">
                  Empanelment Mailer Dispatch Log
                </h3>
                <button
                  onClick={() => setIsEmailModalOpen(true)}
                  className="px-3 py-1 rounded-xl bg-[#dc2626] text-white text-xs font-bold"
                >
                  + New Email
                </button>
              </div>

              {emailLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No automated or manual emails logged for this vendor yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {emailLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-2xl border border-slate-200/80 bg-white space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs">{log.subject}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                            log.status === "SENT"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        To: {log.recipient} • Sent:{" "}
                        {new Date(log.sentAt || log.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      {log.status !== "SENT" && (
                        <button
                          onClick={() => handleRetryEmail(log.id)}
                          disabled={retryingLogId === log.id}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1"
                        >
                          <RotateCw className="w-3 h-3" />
                          <span>{retryingLogId === log.id ? "Retrying..." : "Retry Dispatch"}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 3: ACTIVITY AUDIT */}
          {/* ========================================================== */}
          {activeTab === "activity" && (
            <div className="space-y-3">
              <h3 className="font-bold text-xs text-slate-900">
                Vendor Activity & Security Audit Events
              </h3>
              {activityLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No security or submission events logged yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {activityLogs.map((act) => (
                    <div
                      key={act.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{act.action.replace(/_/g, " ")}</p>
                        {act.details && <p className="text-slate-500 text-[11px]">{act.details}</p>}
                        <p className="text-[9px] font-mono text-slate-400 mt-0.5">
                          Actor: {act.actorName || act.actorType}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {new Date(act.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 4: SEND VENDOR NOTIFICATION */}
          {/* ========================================================== */}
          {activeTab === "notifications" && (
            <div className="space-y-5">
              {/* Send Form */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/60 space-y-3">
                <div className="flex items-center gap-2 text-indigo-800">
                  <MessageSquarePlus className="w-4 h-4" />
                  <h3 className="font-bold text-xs">Send In-Portal Notification to Vendor</h3>
                </div>
                <p className="text-[11px] text-indigo-600">
                  Message will appear as a popup on vendor&apos;s dashboard when they log in.
                </p>

                {/* Type Selector */}
                <div>
                  <label className="text-[10px] font-semibold text-slate-600 mb-1 block">Notification Type</label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "GENERAL", label: "General", color: "bg-slate-800 text-white", outline: "border-slate-300" },
                      { key: "DOCUMENT_REQUEST", label: "📄 Doc Request", color: "bg-amber-600 text-white", outline: "border-amber-300" },
                      { key: "URGENT", label: "🚨 Urgent", color: "bg-red-600 text-white", outline: "border-red-300" },
                      { key: "INFO", label: "ℹ️ Info", color: "bg-blue-600 text-white", outline: "border-blue-300" },
                    ].map((t) => (
                      <button
                        key={t.key}
                        onClick={() => setNotifType(t.key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                          notifType === t.key ? t.color : `bg-white ${t.outline} text-slate-600 hover:bg-slate-50`
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="text-[10px] font-semibold text-slate-600 mb-1 block">Title *</label>
                  <input
                    type="text"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="e.g., Upload Your Aadhar Card"
                    maxLength={80}
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                </div>

                {/* Message */}
                <div>
                  <label className="text-[10px] font-semibold text-slate-600 mb-1 block">Message *</label>
                  <textarea
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    placeholder="e.g., Please upload your Aadhar front & back through the Document Vault to proceed with empanelment."
                    maxLength={500}
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
                  />
                  <p className="text-[9px] text-slate-400 text-right">{notifMessage.length}/500</p>
                </div>

                {/* Send Button */}
                {notifSuccess && (
                  <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                    {notifSuccess}
                  </div>
                )}
                <button
                  onClick={handleSendNotification}
                  disabled={sendingNotif || !notifTitle.trim() || !notifMessage.trim()}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {sendingNotif ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )}
                  {sendingNotif ? "Sending..." : "Send Notification to Vendor Portal"}
                </button>
              </div>

              {/* Sent Notifications History */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-2">
                  Previously Sent Notifications
                  {sentNotifications.length > 0 && (
                    <span className="ml-2 px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px]">
                      {sentNotifications.length}
                    </span>
                  )}
                </h4>
                {loadingSentNotifs ? (
                  <div className="p-6 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading...
                  </div>
                ) : sentNotifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    No notifications sent yet. Use the form above to send your first message.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sentNotifications.map((n: any) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs ${
                          n.type === "URGENT"
                            ? "bg-red-50 border-red-200"
                            : n.type === "DOCUMENT_REQUEST"
                            ? "bg-amber-50 border-amber-200"
                            : n.type === "INFO"
                            ? "bg-blue-50 border-blue-200"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-slate-900 truncate">{n.title}</p>
                            <p className="text-slate-600 text-[11px] mt-0.5 line-clamp-2">{n.message}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                n.type === "URGENT"
                                  ? "bg-red-200 text-red-800"
                                  : n.type === "DOCUMENT_REQUEST"
                                  ? "bg-amber-200 text-amber-800"
                                  : n.type === "INFO"
                                  ? "bg-blue-200 text-blue-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {n.type?.replace("_", " ")}
                            </span>
                            <p className="text-[9px] text-slate-400 mt-1 font-mono">
                              {new Date(n.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 pt-1.5 border-t border-black/5">
                          <span
                            className={`text-[10px] font-semibold ${n.isRead ? "text-emerald-600" : "text-slate-400"}`}
                          >
                            {n.isRead ? "✓ Read" : "Unread"}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${n.isDismissed ? "text-slate-400" : "text-indigo-500"}`}
                          >
                            {n.isDismissed ? "Dismissed" : "Active"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleUpdate("REJECTED")}
              disabled={saving || deleting || suspending}
              className="px-3.5 py-2 sm:py-2.5 rounded-2xl border border-rose-200/80 bg-rose-50/80 hover:bg-rose-100 text-rose-700 font-semibold flex items-center gap-1.5 transition-colors text-xs disabled:opacity-50 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Reject</span>
            </button>
            <button
              onClick={handleDeleteApplication}
              disabled={saving || deleting || suspending}
              title="Permanently remove junk or duplicate test lead"
              className="px-3.5 py-2 sm:py-2.5 rounded-2xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-1.5 transition-colors text-xs disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{deleting ? "Deleting..." : "Discard"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {application.status === "APPROVED" && (
              <button
                onClick={() => setIsSuspendModalOpen(true)}
                disabled={saving || deleting || suspending}
                className="px-3.5 py-2.5 rounded-2xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold flex items-center gap-1.5 transition-colors text-xs disabled:opacity-50 cursor-pointer"
                title="Suspend contractor privileges"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                <span>Suspend</span>
              </button>
            )}

            {application.status === "SUSPENDED" && (
              <button
                onClick={() => handleUpdate("APPROVED")}
                disabled={saving || deleting || suspending}
                className="px-4 py-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1.5 transition-colors text-xs disabled:opacity-50 cursor-pointer"
                title="Restore contractor to approved empanelment status"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Re-activate</span>
              </button>
            )}

            <button
              onClick={() => handleUpdate("DOCS_REQUESTED")}
              disabled={saving || deleting || suspending}
              className="px-4 py-2.5 rounded-2xl border border-purple-200/80 bg-purple-50/80 hover:bg-purple-100 text-purple-800 font-semibold transition-colors text-xs disabled:opacity-50 cursor-pointer"
            >
              Request Docs
            </button>

            {application.status !== "APPROVED" && (
              <button
                onClick={() => handleUpdate("APPROVED")}
                disabled={saving || deleting || suspending}
                className="px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-black text-white font-semibold shadow-xs flex items-center gap-2 transition-all text-xs disabled:opacity-50 active:scale-[0.99] cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                <span>{saving ? "Processing..." : "Approve & Empanel"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const emailModalMarkup = isEmailModalOpen && (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-md" onClick={() => setIsEmailModalOpen(false)} />

          <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-slate-950 text-base">Send Email via HiPRO Automail</h3>
                <p className="text-xs text-slate-500">To: {application.email}</p>
              </div>
              <button
                onClick={() => setIsEmailModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {emailModalError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs">
                {emailModalError}
              </div>
            )}

            {emailModalSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                {emailModalSuccess}
              </div>
            )}

            <form onSubmit={handleSendManualEmail} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  From Mailbox / Alias
                </label>
                {loadingMailContext ? (
                  <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading mailboxes &amp; aliases...
                  </div>
                ) : senderOptions.length > 1 ? (
                  <select
                    value={`${selectedMailboxId}::${activeSenderEmail}`}
                    onChange={(e) => {
                      const [mbId, senderEmail] = e.target.value.split("::");
                      setSelectedMailboxId(mbId || "");
                      setSelectedSenderEmail(senderEmail || "");
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 text-slate-800 font-mono font-semibold"
                  >
                    {senderOptions.map((opt) => (
                      <option key={`${opt.mailboxId}::${opt.email}`} value={`${opt.mailboxId}::${opt.email}`}>
                        {opt.email} ({opt.isAlias ? `Alias · ${opt.label}` : opt.label})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-mono font-bold text-emerald-800">
                    {activeSenderEmail}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email Template
                </label>
                <select
                  value={emailTemplate}
                  onChange={(e) => {
                    const t = e.target.value;
                    setEmailTemplate(t);
                    if (t === "DOCS_REQUESTED") {
                      setEmailSubject("Clarification & Document Revision Required - Hindustan Projects Empanelment");
                      setEmailBody(`Dear ${application.contactName},\n\nPlease review the requested updates to your empanelment application dossier.\n\nRemarks:\n${remarks || "Please re-upload a clear copy of your GSTIN certificate and cancelled cheque."}\n\nYou can re-upload your files directly by signing in to the Vendor Portal.\n\nWarm regards,\nHindustan Projects Procurement Team`);
                    } else if (t === "INVITATION") {
                      setEmailSubject("Your HiPRO Vendor Portal Account is Ready - Invitation & Activation");
                      setEmailBody(`Dear ${application.contactName},\n\nWe are pleased to invite ${application.companyName} to the HiPRO Vendor Partner Portal.\n\nPlease activate your account to browse live construction tenders and generate 24-hr site gate passes.\n\nWarm regards,\nHindustan Projects Team`);
                    } else if (t === "APPROVED") {
                      setEmailSubject("Congratulations! Empanelment Approved - Hindustan Projects");
                      setEmailBody(`Dear ${application.contactName},\n\nWe are pleased to inform you that ${application.companyName} has been approved as an empanelled contractor (${tier}) under ${category}.\n\nYour official PVC Smart Card credentials are now active.\n\nWarm regards,\nHindustan Projects`);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 text-slate-800 font-semibold"
                >
                  <option value="CUSTOM">Custom Ad-hoc Message</option>
                  <option value="DOCS_REQUESTED">Document Revision Request</option>
                  <option value="INVITATION">Vendor Portal Account Invitation</option>
                  <option value="APPROVED">Empanelment Approval Notification</option>
                </select>
              </div>

              {/* AI Draft Assistant */}
              <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-800 shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Draft with AI</span>
                  </div>
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAiDraftEmail();
                      }
                    }}
                    placeholder="e.g. Ask for updated GST & cancelled cheque..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleAiDraftEmail}
                    disabled={aiDrafting}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 shrink-0"
                  >
                    {aiDrafting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    <span>{aiDrafting ? "Drafting..." : "AI Draft"}</span>
                  </button>
                </div>
                {aiError && <p className="text-[11px] text-red-600">{aiError}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Subject Line *
                </label>
                <input
                  type="text"
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="e.g. Action Required: Document Update for Empanelment"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email Body (Automail HTML Wrapper automatically applied) *
                </label>
                <textarea
                  rows={6}
                  required
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Type message text here..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50 font-mono"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="px-5 py-2 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingEmail ? "Dispatching..." : "Send Email"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
  );

  const previewModalMarkup = previewDoc && (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={() => setPreviewDoc(null)}
    >
      <div
        className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Lightbox Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 truncate">{previewDoc.title}</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 uppercase shrink-0">
              {previewDoc.type}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={previewDoc.type === "pdf" && pdfBlobUrl ? pdfBlobUrl : previewDoc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open</span>
            </a>
            <a
              href={previewDoc.url}
              download={`${application.trackingId}_${previewDoc.title.replace(/\s+/g, "_")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={() => setPreviewDoc(null)}
              className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lightbox Body */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100/60 min-h-[300px]">
          {previewDoc.type === "pdf" ? (
            <iframe
              src={pdfBlobUrl || previewDoc.url}
              title={previewDoc.title}
              className="w-full h-[72vh] rounded-xl shadow-inner border border-slate-200 bg-white"
            />
          ) : (
            <div className="max-h-[75vh] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewDoc.url}
                alt={previewDoc.title}
                className="max-h-[72vh] max-w-full object-contain rounded-xl shadow-md border border-slate-200/60"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const suspendModalMarkup = isSuspendModalOpen && (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Suspend Contractor Account</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Suspending {application.companyName || application.contactName} ({application.trackingId}) will revoke active tender bidding privileges and site gate pass generation.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Reason for Suspension / Debarment
              </label>
              <textarea
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="e.g. Failure to comply with safety norms at Project Site B, or pending investigation..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsSuspendModalOpen(false);
                  setSuspendReason("");
                }}
                disabled={suspending}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSuspendContractor}
                disabled={suspending}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {suspending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                <span>{suspending ? "Suspending..." : "Confirm Suspension"}</span>
              </button>
            </div>
          </div>
        </div>
  );

  return (
    <>
      {typeof document !== "undefined" ? createPortal(drawerMarkup, document.body) : drawerMarkup}
      {emailModalMarkup && (typeof document !== "undefined" ? createPortal(emailModalMarkup, document.body) : emailModalMarkup)}
      {suspendModalMarkup && (typeof document !== "undefined" ? createPortal(suspendModalMarkup, document.body) : suspendModalMarkup)}
      {previewModalMarkup && (typeof document !== "undefined" ? createPortal(previewModalMarkup, document.body) : previewModalMarkup)}
      {/* Modern High-End Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        title="Permanently Delete Application?"
        description="Are you sure you want to permanently discard this contractor dossier? This action cannot be undone and will purge all application records and uploaded documents."
        itemName={application ? `${application.trackingId} — ${application.companyName || application.contactName}` : ""}
        itemDetails={
          application
            ? [
                { label: "Tracking ID", value: application.trackingId },
                { label: "Contractor", value: application.contactName || "—" },
                { label: "Firm / Business", value: application.companyName || "—" },
                { label: "Trade Category", value: application.category || "General Contractor" },
                { label: "Current Status", value: application.status },
              ]
            : []
        }
        isDeleting={deleting}
        error={drawerDeleteError}
        confirmButtonText="Delete Application"
        onConfirm={handleConfirmDeleteApplication}
        onClose={() => {
          if (!deleting) {
            setIsDeleteModalOpen(false);
            setDrawerDeleteError("");
          }
        }}
      />
    </>
  );
}
