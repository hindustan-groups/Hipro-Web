import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

test('1. Registration form & shared config support 100% Admin-dynamic SUPPLIER types, options, multi-subcategories & slug prefill', () => {
  const apply = read('frontend/app/empanelment/apply/page.tsx');
  const formCfgLib = read('frontend/lib/empanelmentFormConfig.ts');
  const catStudio = read('frontend/app/admin/empanelment/categories/page.tsx');
  const formEditor = read('frontend/components/admin/empanelment/FormOptionsEditor.tsx');

  assert.match(formCfgLib, /value:\s*"SUPPLIER"/, 'Form config must define SUPPLIER vendor type with isSupplierFlow');
  assert.match(formCfgLib, /isSupplierFlow:\s*true/, 'SUPPLIER vendor type must set isSupplierFlow: true');
  assert.match(formCfgLib, /Manufacturer \/ Factory/, 'Supplier types must include Manufacturer / Factory');
  assert.match(formCfgLib, /Authorized Dealer \/ Distributor/, 'Supplier types must include Authorized Dealer / Distributor');
  assert.match(formCfgLib, /Wholesaler \/ Stockist/, 'Supplier types must include Wholesaler / Stockist');
  assert.match(formCfgLib, /Retail Shop \/ Hardware Store/, 'Supplier types must include Retail Shop / Hardware Store');
  assert.match(formCfgLib, /Machinery & Equipment Supplier/, 'Supplier types must include Machinery & Equipment Supplier');
  assert.match(formCfgLib, /Sikkim/, 'Default states must include all Indian states (e.g., Sikkim, Arunachal, Tripura)');

  assert.match(apply, /\/api\/empanelment\/form-config/, 'Apply form must load dynamic options from /api/empanelment/form-config');
  assert.match(apply, /slug:\s*c\.slug/, 'Apply form must preserve category slug for dynamic URL prefill');
  assert.match(apply, /toggleSubcategoryId/, 'Apply form must support multi-select subcategories');
  assert.match(apply, /__OTHER_SUPPLIER__/, 'Supplier types must support custom other supplier type');
  assert.match(apply, /supplierType:/, 'Submit payload must send supplierType');
  assert.match(apply, /categoryId:/, 'Submit payload must send categoryId when matched');

  assert.match(catStudio, /FormOptionsEditor/, 'Admin Category Studio must embed FormOptionsEditor');
  assert.match(catStudio, /catAudience/, 'Admin Category Studio must configure Category Audience (ALL/SUPPLIER/CONTRACTOR)');
  assert.match(formEditor, /\/api\/empanelment\/admin\/form-config/, 'FormOptionsEditor must persist dynamic options to /api/empanelment/admin/form-config');
});

test('2. Backend schema, seed sync, category creation & routes support SUPPLIER and Other->MasterCategory', () => {
  const schema = read('backend/prisma/schema.prisma');
  const bootSchema = read('backend/src/lib/ensureEmpanelmentSchema.ts');
  const categorySvc = read('backend/src/services/vendorCategoryService.ts');
  const routes = read('backend/src/routes/empanelment.ts');
  const portalRoutes = read('backend/src/routes/vendorPortal.ts');

  assert.match(schema, /supplierType\s+String\?/, 'Prisma VendorApplication must define nullable supplierType');
  assert.match(schema, /registrationFormConfig\s+String\?/, 'Prisma EmpanelmentContent must define registrationFormConfig');
  assert.match(schema, /audience\s+String\s+@default\("ALL"\)/, 'Prisma VendorCategory must define audience');
  assert.match(bootSchema, /ADD COLUMN IF NOT EXISTS "supplierType" TEXT/, 'Boot schema sync must safely add supplierType without altering existing rows');
  assert.match(bootSchema, /ADD COLUMN IF NOT EXISTS "registrationFormConfig" TEXT/, 'Boot schema sync must add registrationFormConfig');
  assert.match(bootSchema, /ADD COLUMN IF NOT EXISTS "audience" TEXT/, 'Boot schema sync must add category audience');
  assert.match(categorySvc, /export async function findOrCreateMasterCategory/, 'vendorCategoryService must export findOrCreateMasterCategory');
  assert.match(routes, /\/admin\/form-config/, 'Admin form-config routes must exist');
  assert.match(routes, /\/form-config/, 'Public form-config route must exist');
  assert.match(routes, /createNewCategory/, 'Admin status PATCH route must support creating a new Master Category from Other');
  assert.match(routes, /category === ["']UNASSIGNED["']/, 'Admin applications GET route must support UNASSIGNED category filter');
  assert.match(routes, /entityType/, 'Admin applications GET route must support entityType filter');
  assert.doesNotMatch(
    portalRoutes,
    /s\.includes\("suppl"\)/,
    'Backend normalizeCategoryKey must not hijack any category containing "suppl" into material-supply'
  );
});

test('3. Admin Review Drawer fixes phantom category, Other approval flow & Document Lightbox z-index/Portal', () => {
  const drawer = read('frontend/components/admin/empanelment/ApplicationReviewDrawer.tsx');
  const deleteModal = read('frontend/components/admin/DeleteConfirmModal.tsx');

  assert.doesNotMatch(
    drawer,
    /Civil Works & Structural Execution/,
    'Phantom category "Civil Works & Structural Execution" must be removed from ApplicationReviewDrawer'
  );
  assert.match(drawer, /createPortal/, 'ApplicationReviewDrawer must portal modals and lightbox to document.body');
  assert.match(drawer, /z-\[100\]/, 'Drawer backdrop/panel must use z-[100] above admin layout');
  assert.match(drawer, /z-\[130\]/, 'Document preview lightbox must use z-[130] above drawer & secondary modals');
  assert.doesNotMatch(drawer, /\bz-60\b|\bz-70\b/, 'Invalid Tailwind v3 z-60/z-70 classes must not be used');
  assert.match(drawer, /createNewCategoryMode/, 'Drawer must allow creating a new Master Category from Applicant Specified Other');
  assert.match(drawer, /URL\.createObjectURL/, 'PDF document preview must convert base64 data URI to Blob URL for iframe rendering');
  assert.match(deleteModal, /createPortal/, 'DeleteConfirmModal must portal to document.body above drawer');
  assert.match(deleteModal, /z-\[140\]/, 'DeleteConfirmModal must sit at z-[140] above drawer');
});

test('4. Admin filters, Directory dossier, TenderCreateModal & Vendor Portal alignment', () => {
  const appsPage = read('frontend/app/admin/empanelment/applications/page.tsx');
  const dirPage = read('frontend/app/admin/empanelment/directory/page.tsx');
  const tenderModal = read('frontend/components/admin/empanelment/TenderCreateModal.tsx');
  const portalCtx = read('frontend/app/empanelment/portal/context.tsx');
  const portalProfile = read('frontend/app/empanelment/portal/profile/page.tsx');
  const portalTenders = read('frontend/app/empanelment/portal/tenders/page.tsx');

  assert.match(appsPage, /entityTypeFilter/, 'Applications page must support Vendor / Entity Type filtering');
  assert.match(appsPage, /value="UNASSIGNED"/, 'Applications page must support filtering Unassigned / Other applications');
  assert.match(dirPage, /vendor\.accountNumber \|\| vendor\.bankAccountNumber \|\| ["']—["']/, 'Directory Print Dossier must fallback from canonical accountNumber');
  assert.match(tenderModal, /dueDate:\s*formData\.deadline/, 'TenderCreateModal must send dueDate expected by backend');
  assert.match(tenderModal, /value="CLASS_A"/, 'TenderCreateModal must use CLASS_A/CLASS_B/CLASS_C tier values');
  assert.doesNotMatch(tenderModal, /value="TIER_A"/, 'TenderCreateModal must not use legacy TIER_A value');
  assert.match(portalCtx, /supplierType\?: string \| null;/, 'VendorPortal context must include supplierType');
  assert.match(portalProfile, /entityType === "SUPPLIER"/, 'Vendor portal profile must display SUPPLIER type & supplied items');
  assert.doesNotMatch(
    portalTenders,
    /<option value="Civil Construction">Civil Construction<\/option>/,
    'Vendor portal tenders filter must load categories dynamically instead of hardcoding options'
  );
});
