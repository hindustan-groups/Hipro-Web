import { Suspense } from "react";
import CrmQuotationsBoard from "@/components/work/CrmQuotationsBoard";

export default function AdminQuotationsPage() {
  return (
    <Suspense fallback={null}>
      <CrmQuotationsBoard portalMode="admin" />
    </Suspense>
  );
}
