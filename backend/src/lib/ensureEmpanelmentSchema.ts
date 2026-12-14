import { prisma } from "./db";

/**
 * Ensures additive Vendor/Empanelment columns and tables exist in production/local PostgreSQL
 * on server boot so deployments never crash if prisma migrate wasn't run manually.
 */
export async function ensureEmpanelmentSchema(): Promise<void> {
  const statements = [
    `ALTER TABLE "VendorApplication"
      ADD COLUMN IF NOT EXISTS "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "experienceYears" TEXT,
      ADD COLUMN IF NOT EXISTS "projectScale" TEXT,
      ADD COLUMN IF NOT EXISTS "aadharFrontUrl" TEXT,
      ADD COLUMN IF NOT EXISTS "aadharBackUrl" TEXT,
      ADD COLUMN IF NOT EXISTS "categoryId" TEXT,
      ADD COLUMN IF NOT EXISTS "supplierType" TEXT;`,
    `ALTER TABLE "EmpanelmentContent"
      ADD COLUMN IF NOT EXISTS "gatePassEnabled" BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "registrationFormConfig" TEXT;`,
    `ALTER TABLE "VendorCategory"
      ADD COLUMN IF NOT EXISTS "audience" TEXT NOT NULL DEFAULT 'ALL';`,
    `CREATE TABLE IF NOT EXISTS "VendorCategory" (
      "id" TEXT NOT NULL,
      "slug" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "nameHindi" TEXT,
      "description" TEXT,
      "icon" TEXT,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "VendorCategory_pkey" PRIMARY KEY ("id")
    );`,
    `CREATE TABLE IF NOT EXISTS "VendorSubcategory" (
      "id" TEXT NOT NULL,
      "categoryId" TEXT NOT NULL,
      "slug" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "nameHindi" TEXT,
      "description" TEXT,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "VendorSubcategory_pkey" PRIMARY KEY ("id")
    );`,
    `CREATE TABLE IF NOT EXISTS "VendorApplicationSubcategory" (
      "id" TEXT NOT NULL,
      "applicationId" TEXT NOT NULL,
      "subcategoryId" TEXT NOT NULL,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "VendorApplicationSubcategory_pkey" PRIMARY KEY ("id")
    );`,
    `CREATE TABLE IF NOT EXISTS "VendorNotification" (
      "id" TEXT NOT NULL,
      "vendorId" TEXT NOT NULL,
      "type" TEXT NOT NULL DEFAULT 'GENERAL',
      "title" TEXT NOT NULL,
      "message" TEXT NOT NULL,
      "isRead" BOOLEAN NOT NULL DEFAULT false,
      "isDismissed" BOOLEAN NOT NULL DEFAULT false,
      "sentBy" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "readAt" TIMESTAMP(3),
      CONSTRAINT "VendorNotification_pkey" PRIMARY KEY ("id")
    );`,
    `CREATE INDEX IF NOT EXISTS "VendorNotification_vendorId_idx" ON "VendorNotification"("vendorId");`,
    `CREATE INDEX IF NOT EXISTS "VendorNotification_isRead_idx" ON "VendorNotification"("isRead");`,
    `DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'VendorNotification_vendorId_fkey'
      ) THEN
        ALTER TABLE "VendorNotification"
          ADD CONSTRAINT "VendorNotification_vendorId_fkey"
          FOREIGN KEY ("vendorId")
          REFERENCES "VendorApplication"("id")
          ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$;`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "VendorCategory_slug_key" ON "VendorCategory"("slug");`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "VendorSubcategory_categoryId_slug_key" ON "VendorSubcategory"("categoryId", "slug");`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "VendorApplicationSubcategory_applicationId_subcategoryId_key" ON "VendorApplicationSubcategory"("applicationId", "subcategoryId");`,
    `ALTER TABLE "VendorCategory" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;`,
    `ALTER TABLE "VendorSubcategory" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;`,
    `INSERT INTO "VendorCategory" ("id", "slug", "name", "nameHindi", "description", "icon", "sortOrder", "isActive", "updatedAt") VALUES
      ('cat-civil-construction', 'civil-construction', 'Civil Construction', 'आरसीसी एवं चिनाई', 'RCC structural works, masonry, and general civil construction', 'hard-hat', 1, true, CURRENT_TIMESTAMP),
      ('cat-electrical-mep', 'electrical-mep', 'Electrical & MEP', 'विद्युत एवं सबस्टेशन', 'Electrical power distribution, substations, lighting, and MEP', 'zap', 2, true, CURRENT_TIMESTAMP),
      ('cat-plumbing-sanitation', 'plumbing-sanitation', 'Plumbing & Sanitation', 'प्लंबिंग एवं स्वच्छता', 'Internal water supply, drainage, sewerage, and sanitation pipelines', 'droplets', 3, true, CURRENT_TIMESTAMP),
      ('cat-fabrication-peb', 'fabrication-peb', 'Fabrication & PEB', 'फैब्रिकेशन एवं स्टील', 'Pre-engineered steel buildings, sheds, structural fabrication, and trusses', 'hammer', 4, true, CURRENT_TIMESTAMP),
      ('cat-flooring-finishing', 'flooring-finishing', 'Flooring & Finishing', 'फ्लोरिंग एवं फिनिशिंग', 'Industrial flooring, tiling, waterproofing, and high-spec civil finishes', 'paintbrush', 5, true, CURRENT_TIMESTAMP),
      ('cat-material-supply', 'material-supply', 'Material Supply', 'निर्माण सामग्री आपूर्ति', 'Bulk supply of cement, steel, aggregates, bricks, and construction consumables', 'truck', 6, true, CURRENT_TIMESTAMP)
    ON CONFLICT ("slug") DO UPDATE SET
      "nameHindi" = EXCLUDED."nameHindi",
      "description" = EXCLUDED."description",
      "icon" = EXCLUDED."icon",
      "updatedAt" = CURRENT_TIMESTAMP;`,
    `INSERT INTO "VendorSubcategory" ("id", "categoryId", "slug", "name", "nameHindi", "description", "sortOrder", "isActive", "updatedAt") VALUES
      ('sub-rcc-foundations-footings', 'cat-civil-construction', 'rcc-foundations-footings', 'RCC Foundations & Footings', 'आरसीसी नींव एवं फुटिंग', 'Excavation, footings, raft, and foundation RCC works', 1, true, CURRENT_TIMESTAMP),
      ('sub-masonry-brickwork', 'cat-civil-construction', 'masonry-brickwork', 'Masonry & Brickwork', 'चिनाई एवं ईंट कार्य', 'Red brick, AAC block, and stone masonry works', 2, true, CURRENT_TIMESTAMP),
      ('sub-shuttering-scaffolding', 'cat-civil-construction', 'shuttering-scaffolding', 'Shuttering & Scaffolding', 'शटरिंग एवं पाड़', 'Formwork, shuttering plates, and scaffolding systems', 3, true, CURRENT_TIMESTAMP),
      ('sub-structural-concrete-works', 'cat-civil-construction', 'structural-concrete-works', 'Structural Concrete Works', 'संरचनात्मक कंक्रीट कार्य', 'Columns, beams, slabs, and shear wall structural concreting', 4, true, CURRENT_TIMESTAMP),
      ('sub-plastering-civil-finishing', 'cat-civil-construction', 'plastering-civil-finishing', 'Plastering & Civil Finishing', 'प्लास्टर एवं फिनिशिंग', 'Internal/external cement sand plaster and civil touchups', 5, true, CURRENT_TIMESTAMP),
      ('sub-electrical-installation', 'cat-electrical-mep', 'electrical-installation', 'Electrical Installation', 'विद्युत स्थापना कार्य', 'Internal wiring, conduit piping, and electrical fittings', 1, true, CURRENT_TIMESTAMP),
      ('sub-substation-transformer-works', 'cat-electrical-mep', 'substation-transformer-works', 'Substation & Transformer Works', 'सबस्टेशन एवं ट्रांसफॉर्मर', 'HT/LT substation installation, transformers, and switchyards', 2, true, CURRENT_TIMESTAMP),
      ('sub-ht-lt-panel-cabling', 'cat-electrical-mep', 'ht-lt-panel-cabling', 'HT/LT Panel & Cabling', 'एचटी/एलटी पैनल एवं केबलिंग', 'Distribution boards, busbars, and power cable laying', 3, true, CURRENT_TIMESTAMP),
      ('sub-lighting-systems', 'cat-electrical-mep', 'lighting-systems', 'Lighting Systems', 'प्रकाश व्यवस्था कार्य', 'High-mast, street lighting, and commercial illumination', 4, true, CURRENT_TIMESTAMP),
      ('sub-fire-alarm-electrical-safety', 'cat-electrical-mep', 'fire-alarm-electrical-safety', 'Fire Alarm & Electrical Safety', 'फायर अलार्म एवं सुरक्षा', 'Fire detection, earthing, lightning arresters, and surge protection', 5, true, CURRENT_TIMESTAMP),
      ('sub-water-supply-systems', 'cat-plumbing-sanitation', 'water-supply-systems', 'Water Supply Systems', 'जल आपूर्ति प्रणालियां', 'CPVC/UPVC/GI water supply piping and overhead tank plumbing', 1, true, CURRENT_TIMESTAMP),
      ('sub-sewerage-drainage', 'cat-plumbing-sanitation', 'sewerage-drainage', 'Sewerage & Drainage', 'सीवरेज एवं जल निकासी', 'Underground drainage, septic tanks, and sewer line connections', 2, true, CURRENT_TIMESTAMP),
      ('sub-sanitary-installation', 'cat-plumbing-sanitation', 'sanitary-installation', 'Sanitary Installation', 'सैनिटरी फिटिंग कार्य', 'Toilets, sanitary fixtures, faucets, and bathroom fittings', 3, true, CURRENT_TIMESTAMP),
      ('sub-industrial-plumbing', 'cat-plumbing-sanitation', 'industrial-plumbing', 'Industrial Plumbing', 'औद्योगिक प्लंबिंग', 'Process water pipelines, effluent piping, and chiller plant plumbing', 4, true, CURRENT_TIMESTAMP),
      ('sub-pumping-systems', 'cat-plumbing-sanitation', 'pumping-systems', 'Pumping Systems', 'पंपिंग प्रणालियां', 'Borewell submersible pumps, booster systems, and fire pumps', 5, true, CURRENT_TIMESTAMP),
      ('sub-structural-steel-fabrication', 'cat-fabrication-peb', 'structural-steel-fabrication', 'Structural Steel Fabrication', 'संरचनात्मक स्टील फैब्रिकेशन', 'Heavy structural steel girders, beams, and columns', 1, true, CURRENT_TIMESTAMP),
      ('sub-pre-engineered-buildings', 'cat-fabrication-peb', 'pre-engineered-buildings', 'Pre-Engineered Buildings', 'प्री-इंजीनियर्ड भवन (PEB)', 'Complete PEB warehouses, factory structures, and framing systems', 2, true, CURRENT_TIMESTAMP),
      ('sub-industrial-sheds', 'cat-fabrication-peb', 'industrial-sheds', 'Industrial Sheds', 'औद्योगिक शेड कार्य', 'Factory sheds, roofing sheets, purlins, and wall cladding', 3, true, CURRENT_TIMESTAMP),
      ('sub-steel-erection-installation', 'cat-fabrication-peb', 'steel-erection-installation', 'Steel Erection & Installation', 'स्टील निर्माण एवं स्थापना', 'On-site crane erection, alignment, and high-strength bolting', 4, true, CURRENT_TIMESTAMP),
      ('sub-welding-metal-works', 'cat-fabrication-peb', 'welding-metal-works', 'Welding & Metal Works', 'वेल्डिंग एवं मेटल कार्य', 'MIG/TIG/Arc welding, metal railings, gates, and staircases', 5, true, CURRENT_TIMESTAMP),
      ('sub-industrial-flooring', 'cat-flooring-finishing', 'industrial-flooring', 'Industrial Flooring', 'औद्योगिक फ्लोरिंग कार्य', 'Tremix, vacuum dewatered, epoxy, and heavy-duty industrial floors', 1, true, CURRENT_TIMESTAMP),
      ('sub-tile-stone-flooring', 'cat-flooring-finishing', 'tile-stone-flooring', 'Tile & Stone Flooring', 'टाइल्स एवं पत्थर फ्लोरिंग', 'Vitrified tiles, granite, Kota stone, and marble installation', 2, true, CURRENT_TIMESTAMP),
      ('sub-waterproofing', 'cat-flooring-finishing', 'waterproofing', 'Waterproofing', 'वाटरप्रूफिंग कार्य', 'Basement, terrace, wet area waterproofing, and membrane systems', 3, true, CURRENT_TIMESTAMP),
      ('sub-painting-coating', 'cat-flooring-finishing', 'painting-coating', 'Painting & Coating', 'पेंटिंग एवं कोटिंग', 'Interior/exterior emulsion, texture painting, and anti-corrosive coatings', 4, true, CURRENT_TIMESTAMP),
      ('sub-interior-exterior-finishing', 'cat-flooring-finishing', 'interior-exterior-finishing', 'Interior & Exterior Finishing', 'आंतरिक एवं बाहरी फिनिशिंग', 'False ceilings, ACP cladding, glass glazing, and decorative works', 5, true, CURRENT_TIMESTAMP),
      ('sub-cement-concrete-materials', 'cat-material-supply', 'cement-concrete-materials', 'Cement & Concrete Materials', 'सीमेंट एवं कंक्रीट सामग्री', 'OPC/PPC bagged cement, ready-mix concrete, and admixtures', 1, true, CURRENT_TIMESTAMP),
      ('sub-steel-tmt-supply', 'cat-material-supply', 'steel-tmt-supply', 'Steel & TMT Supply', 'स्टील एवं टीएमटी सरिया', 'Fe 500D/550D TMT reinforcement bars and structural steel sections', 2, true, CURRENT_TIMESTAMP),
      ('sub-bricks-blocks', 'cat-material-supply', 'bricks-blocks', 'Bricks & Blocks', 'ईंटें एवं ब्लॉक आपूर्ति', 'Red clay bricks, fly ash bricks, and AAC lightweight blocks', 3, true, CURRENT_TIMESTAMP),
      ('sub-sand-aggregates', 'cat-material-supply', 'sand-aggregates', 'Sand & Aggregates', 'रेत एवं बजरी/गिट्टी', 'River sand, M-sand, 10mm/20mm/40mm stone aggregates, and stone dust', 4, true, CURRENT_TIMESTAMP),
      ('sub-electrical-plumbing-materials', 'cat-material-supply', 'electrical-plumbing-materials', 'Electrical & Plumbing Materials', 'विद्युत एवं प्लंबिंग सामग्री', 'Pipes, fittings, cables, switchgear, valves, and bulk MEP supplies', 5, true, CURRENT_TIMESTAMP)
    ON CONFLICT ("categoryId", "slug") DO UPDATE SET
      "name" = EXCLUDED."name",
      "nameHindi" = EXCLUDED."nameHindi",
      "description" = EXCLUDED."description",
      "sortOrder" = EXCLUDED."sortOrder",
      "isActive" = EXCLUDED."isActive",
      "updatedAt" = CURRENT_TIMESTAMP;`,
  ];

  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err: any) {
      console.warn("[BOOT] Empanelment schema sync warning:", err?.message || err);
    }
  }

  // Idempotently ensure all 6 canonical categories and 30 subcategories exist
  try {
    const { seedCanonicalCategories } = await import("../services/vendorCategoryService");
    await seedCanonicalCategories(prisma);
    console.log("[BOOT] Canonical categories & subcategories seeded successfully.");
  } catch (seedErr: any) {
    console.warn("[BOOT] Canonical category seeding warning:", seedErr?.message || seedErr);
  }

  console.log("[BOOT] Empanelment database schema verified.");
}
