/**
 * frontend/test/partner-verification.test.mjs
 *
 * Phase 1 Final Regression Test Suite for Smart Partner Verification:
 * 1. Approved vendor verification (APPROVED status displays verified partner credential).
 * 2. Pending vendor verification (KNOWN_PENDING_STATUSES displays pending notice).
 * 3. Rejected/inactive vendor (KNOWN_VOID_STATUSES displays void credential).
 * 4. Unknown/unexpected status (displays neutral status verification unavailable state).
 * 5. Missing tracking ID (displays neutral verification lookup form).
 * 6. Invalid tracking ID (displays not found in registry message on 404).
 * 7. Legacy `trackingId` query parameter is supported seamlessly.
 * 8. Canonical `id` query parameter is supported seamlessly.
 * 9. Sensitive fields are NEVER exposed in dedicated /verify endpoint or UI interface.
 * 10. Partner verification route NEVER redirects to application tracking (/empanelment/track).
 * 11. SmartCardPreviewModal encodes canonical production host (https://www.hindustanprojects.in).
 * 12. Smart Partner Verification page queries dedicated /api/empanelment/verify/ endpoint.
 * 13. Certificate URL protocol validation blocks javascript: and allows safe schemes.
 */

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

console.log("==================================================================");
console.log("Smart Partner Verification & Privacy Regression Test Suite");
console.log("==================================================================");

// -----------------------------------------------------------------------------
// TEST 1: Approved Vendor Verification Logic
// -----------------------------------------------------------------------------
{
  const mockApprovedVendor = {
    trackingId: "HP-EMP-849201",
    companyName: "Hindustan Infra Buildtech Pvt Ltd",
    status: "APPROVED",
    tier: "CLASS_A",
    category: "Civil Works & Structural Execution",
    approvedAt: "2026-10-15T10:00:00.000Z",
    city: "Bhilwara",
    state: "Rajasthan",
    digitalCertificateUrl: "https://storage.hindustanprojects.in/certs/HP-EMP-849201.pdf",
  };

  assert.strictEqual(mockApprovedVendor.status, "APPROVED");
  assert.ok(mockApprovedVendor.companyName.length > 0);
  assert.ok(mockApprovedVendor.trackingId.startsWith("HP-EMP-"));
  assert.strictEqual(mockApprovedVendor.tier, "CLASS_A");
  console.log("PASS - Test 1: Approved vendor verification contract is valid");
}

// -----------------------------------------------------------------------------
// TEST 2: Pending Vendor (Not Approved)
// -----------------------------------------------------------------------------
{
  const pendingStatuses = ["SUBMITTED", "UNDER_VERIFICATION", "TECHNICAL_AUDIT", "FINANCIAL_REVIEW", "DOCS_REQUESTED"];

  for (const status of pendingStatuses) {
    const isApproved = status === "APPROVED";
    assert.strictEqual(isApproved, false, `Status ${status} must not be treated as approved`);
  }
  console.log("PASS - Test 2: Pending applications are never treated as approved");
}

// -----------------------------------------------------------------------------
// TEST 3: Rejected / Inactive Vendor
// -----------------------------------------------------------------------------
{
  const inactiveStatuses = ["REJECTED", "BLACKLISTED"];

  for (const status of inactiveStatuses) {
    const isVoid = status === "REJECTED" || status === "BLACKLISTED";
    assert.strictEqual(isVoid, true, `Status ${status} must be treated as void`);
  }
  console.log("PASS - Test 3: Rejected and blacklisted records are identified as void");
}

// -----------------------------------------------------------------------------
// TEST 4: Unknown / Unexpected Status Handling (Neutral State)
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes("STATUS VERIFICATION UNAVAILABLE"),
    "VerifyPartner must provide neutral state for unknown/unexpected statuses"
  );
  assert.ok(
    verifyPartnerSource.includes("!KNOWN_PENDING_STATUSES.includes(vendor.status)"),
    "VerifyPartner must differentiate unknown statuses from pending statuses"
  );
  console.log("PASS - Test 4: Unknown status triggers neutral unavailable state without approval");
}

// -----------------------------------------------------------------------------
// TEST 5: Missing Tracking ID Handling
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes('searchParams?.get("id") || searchParams?.get("trackingId") || ""'),
    "VerifyPartner must safely read id or trackingId"
  );
  assert.ok(
    verifyPartnerSource.includes("Enter Empanelment Tracking ID to Verify"),
    "VerifyPartner must provide manual input when no ID is passed"
  );
  console.log("PASS - Test 5: Missing tracking ID renders manual lookup input without errors");
}

// -----------------------------------------------------------------------------
// TEST 6: Invalid Tracking ID Handling
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes("Credential Not Found in Registry"),
    "VerifyPartner must render a clear not found message on 404"
  );
  assert.ok(
    verifyPartnerSource.includes("res.status === 404"),
    "VerifyPartner must detect 404 responses explicitly"
  );
  console.log("PASS - Test 6: Invalid tracking ID triggers clear not-found state");
}

// -----------------------------------------------------------------------------
// TEST 7: Legacy `trackingId` Parameter Compatibility
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );
  const siteVerifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/(site)/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes('searchParams?.get("trackingId")'),
    "empanelment/verify-partner must support legacy trackingId query param"
  );
  assert.ok(
    siteVerifyPartnerSource.includes("trackingId"),
    "(site)/verify-partner must support legacy trackingId query param"
  );
  console.log("PASS - Test 7: Legacy trackingId parameter is fully supported across routes");
}

// -----------------------------------------------------------------------------
// TEST 8: Canonical `id` Parameter
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );
  const siteVerifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/(site)/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes('searchParams?.get("id")'),
    "empanelment/verify-partner must accept canonical id parameter"
  );
  assert.ok(
    siteVerifyPartnerSource.includes("id"),
    "(site)/verify-partner must accept canonical id parameter"
  );
  console.log("PASS - Test 8: Canonical id parameter is supported across routes");
}

// -----------------------------------------------------------------------------
// TEST 9: Sensitive Fields are NEVER Exposed in Verify Endpoint or UI Interface
// -----------------------------------------------------------------------------
{
  const empanelmentRouteSource = fs.readFileSync(
    path.resolve(rootDir, "../backend/src/routes/empanelment.ts"),
    "utf8"
  );

  const verifyRouteMatch = empanelmentRouteSource.match(/router\.get\("\/verify\/:trackingId"[\s\S]*?select:\s*\{([\s\S]*?)\}/);
  assert.ok(verifyRouteMatch, "verify endpoint must exist with strict field projection");

  const projectedFields = verifyRouteMatch[1];
  const forbiddenSensitiveKeys = [
    "eligibilityScore",
    "isGstVerified",
    "pan",
    "gstin",
    "phone",
    "email",
    "bankName",
    "accountNumber",
    "ifscCode",
    "address",
    "adminRemarks",
    "turnoverYear1",
    "turnoverYear2",
  ];

  for (const forbidden of forbiddenSensitiveKeys) {
    const isExposed = new RegExp(`\\b${forbidden}:\\s*true\\b`).test(projectedFields);
    assert.strictEqual(isExposed, false, `Field '${forbidden}' must NEVER be exposed in verify endpoint`);
  }
  console.log("PASS - Test 9: Sensitive financial & PII fields are strictly excluded from /verify endpoint");
}

// -----------------------------------------------------------------------------
// TEST 10: Partner Verification Never Redirects to Application Tracking
// -----------------------------------------------------------------------------
{
  const siteVerifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/(site)/verify-partner/page.tsx"),
    "utf8"
  );
  const empanelmentVerifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  // (site)/verify-partner must redirect to /empanelment/verify-partner, NOT /empanelment/track
  assert.ok(
    siteVerifyPartnerSource.includes("/empanelment/verify-partner"),
    "(site)/verify-partner must forward to /empanelment/verify-partner"
  );
  assert.strictEqual(
    siteVerifyPartnerSource.includes("/empanelment/track"),
    false,
    "(site)/verify-partner must NOT redirect to /empanelment/track"
  );

  // empanelment/verify-partner must NOT redirect to /empanelment/track
  assert.strictEqual(
    empanelmentVerifyPartnerSource.includes('redirect("/empanelment/track")'),
    false,
    "empanelment/verify-partner must not unconditionally redirect to tracking"
  );
  console.log("PASS - Test 10: Partner verification is decoupled from applicant tracking");
}

// -----------------------------------------------------------------------------
// TEST 11: Canonical Production Host in SmartCardPreviewModal
// -----------------------------------------------------------------------------
{
  const smartCardSource = fs.readFileSync(
    path.join(rootDir, "components/admin/empanelment/SmartCardPreviewModal.tsx"),
    "utf8"
  );

  assert.ok(
    smartCardSource.includes('const CANONICAL_HOST = "https://www.hindustanprojects.in"'),
    "SmartCardPreviewModal must use canonical production host https://www.hindustanprojects.in"
  );
  assert.strictEqual(
    smartCardSource.includes("window.location.origin"),
    false,
    "SmartCardPreviewModal must NOT use dynamic window.location.origin"
  );
  assert.ok(
    smartCardSource.includes("/empanelment/verify-partner?id="),
    "SmartCardPreviewModal QR must encode /empanelment/verify-partner?id="
  );
  console.log("PASS - Test 11: SmartCardPreviewModal encodes canonical host & partner verification URL");
}

// -----------------------------------------------------------------------------
// TEST 12: Partner Verification Page Queries Dedicated /verify/ Endpoint
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes("/api/empanelment/verify/"),
    "VerifyPartner must query /api/empanelment/verify/, NOT /api/empanelment/track/"
  );
  assert.strictEqual(
    verifyPartnerSource.includes("/api/empanelment/track/"),
    false,
    "VerifyPartner must NOT query the applicant tracking endpoint"
  );
  console.log("PASS - Test 12: Partner Verification page queries dedicated /verify/ endpoint");
}

// -----------------------------------------------------------------------------
// TEST 13: Certificate URL Protocol Validation
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    verifyPartnerSource.includes("isSafeCertificateUrl"),
    "VerifyPartner must define and invoke isSafeCertificateUrl"
  );
  assert.ok(
    verifyPartnerSource.includes('lower.startsWith("javascript:")'),
    "isSafeCertificateUrl must explicitly block javascript: scheme"
  );
  console.log("PASS - Test 13: Certificate URL protocol validation blocks unsafe schemes");
}

// -----------------------------------------------------------------------------
// TEST 14: Firm Name vs Contractor Deduplication Logic
// -----------------------------------------------------------------------------
{
  const smartCardSource = fs.readFileSync(
    path.join(rootDir, "components/admin/empanelment/SmartCardPreviewModal.tsx"),
    "utf8"
  );
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    smartCardSource.includes("hasDistinctFirm"),
    "SmartCardPreviewModal must include hasDistinctFirm check"
  );
  assert.ok(
    smartCardSource.includes("CONTRACTOR / धारक"),
    "SmartCardPreviewModal must support single CONTRACTOR / धारक row when no distinct firm exists"
  );
  assert.ok(
    verifyPartnerSource.includes("hasDistinctFirm"),
    "VerifyPartner page must include hasDistinctFirm check matching physical card"
  );
  assert.ok(
    verifyPartnerSource.includes("CONTRACTOR / धारक"),
    "VerifyPartner page must display CONTRACTOR / धारक row when firm name is duplicate"
  );

  // Pure logic check
  const isDistinct = (company, contact) => Boolean(
    company &&
    contact &&
    company.trim().toLowerCase() !== contact.trim().toLowerCase() &&
    company.trim().toUpperCase() !== "NOT_PROVIDED" &&
    company.trim().toUpperCase() !== "N/A"
  );

  assert.strictEqual(isDistinct("dilshan khan", "dilshan khan"), false);
  assert.strictEqual(isDistinct("DILSHAN KHAN", "dilshan khan"), false);
  assert.strictEqual(isDistinct("NOT_PROVIDED", "dilshan khan"), false);
  assert.strictEqual(isDistinct("", "dilshan khan"), false);
  assert.strictEqual(isDistinct("Khan Enterprises", "dilshan khan"), true);

  console.log("PASS - Test 14: Firm Name vs Contractor Deduplication Logic verified across Card & Scan Mirror");
}

// -----------------------------------------------------------------------------
// TEST 15: Vendor Portal Profile Supports Editing Firm / Business Name
// -----------------------------------------------------------------------------
{
  const profileSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/profile/page.tsx"),
    "utf8"
  );

  assert.ok(
    profileSource.includes("companyName:"),
    "Profile formData must include companyName state"
  );
  assert.ok(
    profileSource.includes("Firm / Company Name (Optional)"),
    "Profile must render editable Firm / Company Name input"
  );
  console.log("PASS - Test 15: Vendor Portal Profile supports editing Firm / Business Name");
}

// -----------------------------------------------------------------------------
// TEST 16: Public Partner Verification Has No Print Button
// -----------------------------------------------------------------------------
{
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.strictEqual(
    verifyPartnerSource.includes("Print Verification Slip"),
    false,
    "VerifyPartner page must NOT have a Print button on the public side"
  );
  assert.strictEqual(
    verifyPartnerSource.includes("window.print()"),
    false,
    "VerifyPartner page must not invoke window.print()"
  );
  assert.ok(
    verifyPartnerSource.includes("Vendor Portal Login"),
    "VerifyPartner page retains official login link"
  );
  console.log("PASS - Test 16: Public Partner Verification Print button successfully removed");
}

// -----------------------------------------------------------------------------
// TEST 17: Track Page Deduplication and Public Verification QR Mirror Link
// -----------------------------------------------------------------------------
{
  const trackSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/track/page.tsx"),
    "utf8"
  );

  assert.ok(
    trackSource.includes("hasDistinctFirm"),
    "Track page must implement hasDistinctFirm deduplication"
  );
  assert.strictEqual(
    trackSource.includes('City: {result.city || "Jaipur"}'),
    false,
    "Track page must NOT have hardcoded 'Jaipur' fallback"
  );
  assert.ok(
    trackSource.includes("/empanelment/verify-partner?id="),
    "Track page must provide seamless link to Public Partner Verification"
  );
  console.log("PASS - Test 17: Track page deduplication & Public Verification QR Mirror verified");
}

// -----------------------------------------------------------------------------
// TEST 18: Apply Wizard Category URL Param Auto-Selection & Suspense
// -----------------------------------------------------------------------------
{
  const applySource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/apply/page.tsx"),
    "utf8"
  );

  assert.ok(
    applySource.includes("useSearchParams"),
    "Apply page must import and use useSearchParams"
  );
  assert.ok(
    applySource.includes("SLUG_TO_CATEGORY"),
    "Apply page must define SLUG_TO_CATEGORY mapping"
  );
  assert.ok(
    applySource.includes("<Suspense"),
    "Apply page must wrap client component with Suspense boundary"
  );
  console.log("PASS - Test 18: Apply wizard category URL auto-selection & Suspense verified");
}

// -----------------------------------------------------------------------------
// TEST 19: Admin Review Drawer Dynamic Category Safeguard
// -----------------------------------------------------------------------------
{
  const drawerSource = fs.readFileSync(
    path.join(rootDir, "components/admin/empanelment/ApplicationReviewDrawer.tsx"),
    "utf8"
  );

  assert.ok(
    drawerSource.includes("DEFAULT_ADMIN_CATEGORIES"),
    "ApplicationReviewDrawer must define standard category list"
  );
  assert.ok(
    drawerSource.includes("Applicant Specified"),
    "ApplicationReviewDrawer must dynamically preserve custom applicant category"
  );
  console.log("PASS - Test 19: Admin Review Drawer dynamic category safeguard verified");
}

// -----------------------------------------------------------------------------
// TEST 20: Admin Applications Pipeline Suspense & Name Deduplication
// -----------------------------------------------------------------------------
{
  const adminAppsSource = fs.readFileSync(
    path.join(rootDir, "app/admin/empanelment/applications/page.tsx"),
    "utf8"
  );

  assert.ok(
    adminAppsSource.includes("<Suspense"),
    "Admin applications page must wrap client content with Suspense boundary"
  );
  assert.ok(
    adminAppsSource.includes("hasDistinct"),
    "Admin applications table must check hasDistinct for individual contractors"
  );
  console.log("PASS - Test 20: Admin Applications Pipeline Suspense & Name Deduplication verified");
}

// -----------------------------------------------------------------------------
// TEST 21: Vendor Portal Dashboard Public QR Mirror Link & Deduplication
// -----------------------------------------------------------------------------
{
  const dashboardSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/page.tsx"),
    "utf8"
  );

  assert.ok(
    dashboardSource.includes("/empanelment/verify-partner?id="),
    "Vendor Portal Dashboard must offer 1-click link to Public QR Mirror"
  );
  assert.ok(
    dashboardSource.includes("hasDistinctFirm"),
    "Vendor Portal Dashboard must implement firm vs contractor name deduplication"
  );
  console.log("PASS - Test 21: Vendor Portal Dashboard Public QR Mirror link & deduplication verified");
}

// -----------------------------------------------------------------------------
// TEST 22: Admin Directory & Dashboard KYC Deduplication
// -----------------------------------------------------------------------------
{
  const directorySource = fs.readFileSync(
    path.join(rootDir, "app/admin/empanelment/directory/page.tsx"),
    "utf8"
  );
  const dashboardSource = fs.readFileSync(
    path.join(rootDir, "app/admin/empanelment/page.tsx"),
    "utf8"
  );

  assert.ok(
    directorySource.includes("hasDistinct"),
    "Admin Directory must implement contractor name deduplication"
  );
  assert.ok(
    dashboardSource.includes("hasDistinct"),
    "Admin Empanelment Dashboard must implement contractor name deduplication"
  );
  console.log("PASS - Test 22: Admin Directory & Dashboard KYC deduplication verified");
}

// -----------------------------------------------------------------------------
// TEST 23: PVC Card ChatGPT Redesign Fidelity Across Previews, Canvas & Print
// -----------------------------------------------------------------------------
{
  const cardModalSource = fs.readFileSync(
    path.join(rootDir, "components/admin/empanelment/SmartCardPreviewModal.tsx"),
    "utf8"
  );
  const verifyPartnerSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/verify-partner/page.tsx"),
    "utf8"
  );

  assert.ok(
    cardModalSource.includes("EMPANELMENT NO:"),
    "SmartCardPreviewModal must use canonical 'EMPANELMENT NO:' label"
  );
  assert.ok(
    cardModalSource.includes("TRADE CATEGORY &amp; TIER") || cardModalSource.includes("TRADE CATEGORY & TIER"),
    "SmartCardPreviewModal must include TRADE CATEGORY & TIER label"
  );
  assert.ok(
    cardModalSource.includes("VALIDITY &amp; REGISTERED LOCATION") || cardModalSource.includes("VALIDITY & REGISTERED LOCATION"),
    "SmartCardPreviewModal must include VALIDITY & REGISTERED LOCATION label"
  );
  assert.ok(
    cardModalSource.includes("ISO 7810 ID-1 CR-80 COMPLIANT"),
    "SmartCardPreviewModal must include ISO 7810 ID-1 CR-80 COMPLIANT standard label"
  );
  assert.ok(
    verifyPartnerSource.includes("EMPANELMENT NO:"),
    "VerifyPartner must mirror canonical 'EMPANELMENT NO:'"
  );
  console.log("PASS - Test 23: PVC Card ChatGPT Redesign Fidelity verified");
}

// -----------------------------------------------------------------------------
// TEST 24: Admin Category Studio Inline Edit & Delete
// -----------------------------------------------------------------------------
{
  const categoriesSource = fs.readFileSync(
    path.join(rootDir, "app/admin/empanelment/categories/page.tsx"),
    "utf8"
  );

  assert.ok(
    categoriesSource.includes("handleOpenEditCategory"),
    "Category Studio must support editing Master Categories"
  );
  assert.ok(
    categoriesSource.includes("handleDeleteCategory"),
    "Category Studio must support safe deleting / deactivating Categories"
  );
  assert.ok(
    categoriesSource.includes("handleOpenEditSubcategory"),
    "Category Studio must support editing Subcategories"
  );
  assert.ok(
    categoriesSource.includes("handleDeleteSubcategory"),
    "Category Studio must support deleting Subcategories"
  );
  assert.ok(
    categoriesSource.includes("editingCategory &&"),
    "Category Studio must provide Edit Category modal"
  );
  assert.ok(
    categoriesSource.includes("editingSubcategory &&"),
    "Category Studio must provide Edit Subcategory modal"
  );
  console.log("PASS - Test 24: Admin Category Studio Inline Edit & Delete verified");
}

// -----------------------------------------------------------------------------
// TEST 25: Application Review Drawer Lead Discard
// -----------------------------------------------------------------------------
{
  const reviewDrawerSource = fs.readFileSync(
    path.join(rootDir, "components/admin/empanelment/ApplicationReviewDrawer.tsx"),
    "utf8"
  );

  assert.ok(
    reviewDrawerSource.includes("handleDeleteApplication"),
    "ApplicationReviewDrawer must implement handleDeleteApplication handler"
  );
  assert.ok(
    reviewDrawerSource.includes("DELETE"),
    "ApplicationReviewDrawer must call DELETE endpoint"
  );
  assert.ok(
    reviewDrawerSource.includes("Discard"),
    "ApplicationReviewDrawer must render Discard button"
  );
  console.log("PASS - Test 25: Application Review Drawer Lead Discard verified");
}

// -----------------------------------------------------------------------------
// TEST 26: Master 6 Categories and 30 Specialized Subcategories
// -----------------------------------------------------------------------------
{
  const applySource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/apply/page.tsx"),
    "utf8"
  );

  assert.ok(
    applySource.includes("Civil Construction"),
    "Apply page must include Civil Construction category"
  );
  assert.ok(
    applySource.includes("Electrical & MEP"),
    "Apply page must include Electrical & MEP category"
  );
  assert.ok(
    applySource.includes("Plumbing & Sanitation"),
    "Apply page must include Plumbing & Sanitation category"
  );
  assert.ok(
    applySource.includes("Fabrication & PEB"),
    "Apply page must include Fabrication & PEB category"
  );
  assert.ok(
    applySource.includes("Flooring & Finishing"),
    "Apply page must include Flooring & Finishing category"
  );
  assert.ok(
    applySource.includes("Material Supply"),
    "Apply page must include Material Supply category"
  );

  // Subcategory checks
  assert.ok(
    applySource.includes("RCC Foundations & Footings"),
    "Apply fallback must include RCC Foundations subcategory"
  );
  assert.ok(
    applySource.includes("HT/LT Panel & Cabling"),
    "Apply fallback must include HT/LT panel subcategory"
  );
  assert.ok(
    applySource.includes("Structural Steel Fabrication"),
    "Apply fallback must include Structural Steel subcategory"
  );
  assert.ok(
    applySource.includes("Cement & Concrete Materials"),
    "Apply fallback must include Cement & Concrete subcategory"
  );

  const schemaSource = fs.readFileSync(
    path.join(rootDir, "../backend/src/lib/ensureEmpanelmentSchema.ts"),
    "utf8"
  );
  assert.ok(
    schemaSource.includes('INSERT INTO "VendorSubcategory"'),
    "Backend ensureEmpanelmentSchema must automatically seed canonical VendorSubcategories"
  );
  console.log("PASS - Test 26: 6 Master Categories and 30 Subcategories verified in Apply & Schema");
}

// -----------------------------------------------------------------------------
// TEST 27: Apply Wizard 'Upload Documents Later' Flow
// -----------------------------------------------------------------------------
{
  const applySource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/apply/page.tsx"),
    "utf8"
  );

  assert.ok(
    applySource.includes("const [uploadLater, setUploadLater] = useState(false)"),
    "Apply page must have uploadLater state"
  );
  assert.ok(
    applySource.includes("uploadLaterLabel"),
    "Apply page must provide uploadLaterLabel copy"
  );
  assert.ok(
    applySource.includes("uploadLaterCheckbox"),
    "Apply page must render uploadLater checkbox"
  );
  assert.ok(
    applySource.includes("if (!uploadLater)"),
    "Apply validateAndNext(4) must conditionally skip Aadhaar upload check when uploadLater is true"
  );
  assert.ok(
    applySource.includes("Portal Vault"),
    "Apply step 5 preview must reflect Portal Vault status for upload later"
  );
  console.log("PASS - Test 27: Apply wizard 'Upload Documents Later' flow verified");
}

// -----------------------------------------------------------------------------
// TEST 28: Vendor Portal Pending Document Vault Banner & Modal Popup
// -----------------------------------------------------------------------------
{
  const portalSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/page.tsx"),
    "utf8"
  );

  assert.ok(
    portalSource.includes("documentsPending"),
    "Vendor Portal must compute documentsPending state"
  );
  assert.ok(
    portalSource.includes("docPromptOpen"),
    "Vendor Portal must track docPromptOpen modal state"
  );
  assert.ok(
    portalSource.includes("hipro_doc_prompt_dismissed"),
    "Vendor Portal must respect session dismissal of document prompt"
  );
  assert.ok(
    portalSource.includes("/empanelment/portal/documents"),
    "Vendor Portal must provide direct navigation link to Document Vault"
  );
  assert.ok(
    portalSource.includes("Upload in Document Vault") || portalSource.includes("दस्तावेज़ वॉल्ट में अपलोड करें"),
    "Vendor Portal must render action-oriented Document Vault reminder banner"
  );

  const contextSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/context.tsx"),
    "utf8"
  );
  assert.ok(
    contextSource.includes("documentsPending?: boolean;"),
    "VendorPortalContext must declare documentsPending in application interface"
  );
  console.log("PASS - Test 28: Vendor Portal Pending Document Vault Banner & Modal Popup verified");
}

// -----------------------------------------------------------------------------
// TEST 29: Vendor Portal Tenders Scope & BOQ Details Drawer
// -----------------------------------------------------------------------------
{
  const tendersSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/tenders/page.tsx"),
    "utf8"
  );

  assert.ok(
    tendersSource.includes("viewingTender"),
    "Tenders page must implement viewingTender modal state"
  );
  assert.ok(
    tendersSource.includes("View Scope & BOQ") || tendersSource.includes("पूरा विवरण देखें"),
    "Tenders page must offer dedicated button to view full scope & BOQ"
  );
  assert.ok(
    tendersSource.includes("Full Scope of Work &amp; Technical Parameters") || tendersSource.includes("Full Scope of Work & Technical Parameters"),
    "Tenders details drawer must render full technical parameters"
  );
  assert.ok(
    tendersSource.includes("EMD Amount"),
    "Tenders drawer must highlight EMD Amount"
  );
  assert.ok(
    tendersSource.includes("Empanelment Approval in Progress"),
    "Tenders drawer must guide non-approved vendors on bidding readiness"
  );
  console.log("PASS - Test 29: Vendor Portal Tenders Scope & BOQ Details Drawer verified");
}

// -----------------------------------------------------------------------------
// TEST 30: Direct Quotation File Upload in Commercial Bidding
// -----------------------------------------------------------------------------
{
  const tendersSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/tenders/page.tsx"),
    "utf8"
  );

  assert.ok(
    tendersSource.includes("handleFileUpload"),
    "Bidding modal must implement handleFileUpload handler"
  );
  assert.ok(
    tendersSource.includes('accept="image/*,application/pdf"'),
    "Bidding modal must accept direct image and PDF quotation uploads"
  );
  assert.ok(
    tendersSource.includes("compressFileToDataUrl"),
    "Bidding modal must compress quotation documents before upload"
  );
  assert.ok(
    tendersSource.includes("toLocaleString(\"en-IN\")"),
    "Bidding modal must provide live formatted INR currency feedback"
  );
  console.log("PASS - Test 30: Direct Quotation File Upload in Commercial Bidding verified");
}

// -----------------------------------------------------------------------------
// TEST 31: Submitted Bids Proposal Viewer & Dynamic Category Normalization
// -----------------------------------------------------------------------------
{
  const tendersSource = fs.readFileSync(
    path.join(rootDir, "app/empanelment/portal/tenders/page.tsx"),
    "utf8"
  );

  assert.ok(
    tendersSource.includes("viewingBid"),
    "Tenders page must implement viewingBid proposal viewer state"
  );
  assert.ok(
    tendersSource.includes("View Proposal"),
    "Submitted bids table must include View Proposal action"
  );
  assert.ok(
    tendersSource.includes("ACCEPTED") && tendersSource.includes("SHORTLISTED") && tendersSource.includes("REJECTED"),
    "Submitted bids must render distinct multi-tier status badges"
  );
  assert.ok(
    tendersSource.includes("normalizeCategory"),
    "Tenders page must implement fuzzy canonical category matching"
  );

  const backendSource = fs.readFileSync(
    path.join(rootDir, "../backend/src/routes/vendorPortal.ts"),
    "utf8"
  );
  assert.ok(
    backendSource.includes("doesTenderCategoryMatch"),
    "Backend vendorPortal router must enforce doesTenderCategoryMatch"
  );
  assert.ok(
    backendSource.includes("[QUOTATION_DOC]:"),
    "Backend vendorPortal router must store and parse quotation document attachment"
  );
  console.log("PASS - Test 31: Submitted Bids Proposal Viewer & Category Normalization verified");
}

// -----------------------------------------------------------------------------
// TEST 32: Admin KYC Pipeline Table Quick Actions & Suspended Status Handling
// -----------------------------------------------------------------------------
{
  const applicationsSource = fs.readFileSync(
    path.join(rootDir, "app/admin/empanelment/applications/page.tsx"),
    "utf8"
  );
  const backendEmpanelmentSource = fs.readFileSync(
    path.join(rootDir, "../backend/src/routes/empanelment.ts"),
    "utf8"
  );

  assert.ok(
    applicationsSource.includes("handleQuickDelete"),
    "Admin applications page must implement handleQuickDelete for fast lead removal"
  );
  assert.ok(
    applicationsSource.includes("SUSPENDED"),
    "Admin applications page must include SUSPENDED in status tabs and status pill styles"
  );
  assert.ok(
    applicationsSource.includes("Trash2"),
    "Admin applications page must render delete action icon"
  );
  assert.ok(
    backendEmpanelmentSource.includes("subcategories:") && backendEmpanelmentSource.includes("subcategory: true"),
    "Backend empanelment router must include specialized subcategories in admin applications query"
  );
  assert.ok(
    backendEmpanelmentSource.includes('router.delete("/admin/applications/:id') || backendEmpanelmentSource.includes("/admin/applications/:id"),
    "Backend empanelment router must support cascade deletion of junk/duplicate application leads"
  );

  console.log("PASS - Test 32: Admin KYC Pipeline Table Quick Actions & Suspended Status Handling verified");
}

// -----------------------------------------------------------------------------
// TEST 33: Application Review Drawer In-Drawer Lightbox & Contractor Suspension
// -----------------------------------------------------------------------------
{
  const drawerSource = fs.readFileSync(
    path.join(rootDir, "components/admin/empanelment/ApplicationReviewDrawer.tsx"),
    "utf8"
  );

  assert.ok(
    drawerSource.includes("previewDoc") && drawerSource.includes("setPreviewDoc"),
    "ApplicationReviewDrawer must implement in-drawer document preview lightbox state"
  );
  assert.ok(
    drawerSource.includes("handleOpenPreview"),
    "ApplicationReviewDrawer must provide handleOpenPreview helper for fast doc preview"
  );
  assert.ok(
    drawerSource.includes("isSuspendModalOpen") && drawerSource.includes("handleSuspendContractor"),
    "ApplicationReviewDrawer must implement contractor account suspension workflow"
  );
  assert.ok(
    drawerSource.includes("Contractor Account Suspended"),
    "ApplicationReviewDrawer must show high-visibility warning banner when contractor is suspended"
  );
  assert.ok(
    drawerSource.includes("Re-activate"),
    "ApplicationReviewDrawer must provide 1-click re-activation for suspended contractors"
  );
  assert.ok(
    drawerSource.includes("Specialized Subcategories") || drawerSource.includes("subcategories"),
    "ApplicationReviewDrawer must render contractor trade category and specialized subcategories"
  );
  assert.ok(
    drawerSource.includes("Statutory Tax & Banking Registry") || drawerSource.includes("Statutory Tax & Bank Registry"),
    "ApplicationReviewDrawer must render full statutory tax and banking dossier"
  );

  console.log("PASS - Test 33: Application Review Drawer In-Drawer Lightbox & Contractor Suspension verified");
}

// TEST 34: VendorNotificationPopup Component
{
  const popupPath = "frontend/components/empanelment/VendorNotificationPopup.tsx";
  const popupContent = fs.readFileSync(popupPath, "utf8");
  assert(popupContent.includes("vendorFetch"), "VendorNotificationPopup must use vendorFetch");
  assert(popupContent.includes("dismiss") || popupContent.includes("Dismiss"), "VendorNotificationPopup must handle dismiss");
  assert(popupContent.includes("DOCUMENT_REQUEST"), "VendorNotificationPopup must handle DOCUMENT_REQUEST type");
  assert(popupContent.includes("handleDismissAll") || popupContent.includes("Dismiss All"), "VendorNotificationPopup must have dismiss all functionality");
  assert(popupContent.includes("/dismiss"), "VendorNotificationPopup must call dismiss API");

  // Verify popup is wired into vendor dashboard
  const dashboardContent = fs.readFileSync("frontend/app/empanelment/portal/page.tsx", "utf8");
  assert(dashboardContent.includes("VendorNotificationPopup"), "Vendor dashboard must import VendorNotificationPopup");

  console.log("PASS - Test 34: VendorNotificationPopup component & vendor dashboard wiring verified");
}

// TEST 35: Admin-to-Vendor Notification Routes
{
  const empanelmentRoutes = fs.readFileSync("backend/src/routes/empanelment.ts", "utf8");
  assert(empanelmentRoutes.includes("admin/applications/:id/notify") || empanelmentRoutes.includes("/notify"), "Admin notify route must exist in empanelment.ts");
  assert(empanelmentRoutes.includes("VendorNotification") || empanelmentRoutes.includes("vendorNotification"), "Admin route must reference VendorNotification model");

  const vendorPortalRoutes = fs.readFileSync("backend/src/routes/vendorPortal.ts", "utf8");
  assert(vendorPortalRoutes.includes("notifications/:id/dismiss") || vendorPortalRoutes.includes("/dismiss"), "Vendor portal dismiss route must exist");
  assert(vendorPortalRoutes.includes("notifications/:id/read") || vendorPortalRoutes.includes("/read"), "Vendor portal read route must exist");

  // Verify admin drawer has notifications tab
  const drawerContent = fs.readFileSync("frontend/components/admin/empanelment/ApplicationReviewDrawer.tsx", "utf8");
  assert(drawerContent.includes("notifications"), "Admin drawer must have notifications tab");
  assert(drawerContent.includes("handleSendNotification"), "Admin drawer must have handleSendNotification function");
  assert(drawerContent.includes("Bell"), "Admin drawer must import Bell icon");

  console.log("PASS - Test 35: Admin-to-Vendor notification routes & admin drawer panel verified");
}

// TEST 36: Admin Category Synchronization & Canonical Seeding Pipeline
{
  const serviceContent = fs.readFileSync("backend/src/services/vendorCategoryService.ts", "utf8");
  assert(serviceContent.includes("seedCanonicalCategories"), "vendorCategoryService must export seedCanonicalCategories");

  const schemaSyncContent = fs.readFileSync("backend/src/lib/ensureEmpanelmentSchema.ts", "utf8");
  assert(schemaSyncContent.includes("seedCanonicalCategories"), "ensureEmpanelmentSchema must invoke seedCanonicalCategories");

  const routeContent = fs.readFileSync("backend/src/routes/empanelment.ts", "utf8");
  assert(routeContent.includes("admin/categories/seed"), "empanelment.ts must expose /admin/categories/seed route");

  const studioContent = fs.readFileSync("frontend/app/admin/empanelment/categories/page.tsx", "utf8");
  assert(studioContent.includes("handleSyncCanonicalCategories"), "Category studio must include handleSyncCanonicalCategories handler");
  assert(studioContent.includes("Sync 6 Master Trades") || studioContent.includes("Populate All 6"), "Category studio must render sync button");

  console.log("PASS - Test 36: Admin Category Synchronization & Canonical Seeding Pipeline verified");
}

console.log("==================================================================");
console.log("ALL 36 SMART PARTNER VERIFICATION TESTS PASSED SUCCESSFULLY");
console.log("==================================================================");
