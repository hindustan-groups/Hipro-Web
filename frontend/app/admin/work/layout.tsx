import AdminWorkNav from "@/components/work/AdminWorkNav";

export default function AdminWorkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div>
      <AdminWorkNav />
      {children}
    </div>
  );
}
