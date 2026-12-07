import { getStaffSessionUser } from "@/lib/staffAuth";
import ErmDocumentsBoard from "@/components/work/ErmDocumentsBoard";

export default async function StaffDocumentsPage() {
  const user = await getStaffSessionUser();
  return <ErmDocumentsBoard portalMode="staff" currentUser={user} />;
}
