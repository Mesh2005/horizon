import { StaffGate } from '@/components/staff/Staff';
import Shell from '@/components/admin/Shell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffGate appName="Horizon Office" subtitle="Leads, lands, buyers and site visits — all in one place." redirectField>
      <Shell>{children}</Shell>
    </StaffGate>
  );
}
