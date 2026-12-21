import { StaffGate } from '@/components/staff/Staff';
import FieldShell from '@/components/field/FieldShell';

export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffGate appName="Horizon Field" subtitle="Visit lands, take property and deed photos, and send them straight to the office.">
      <FieldShell>{children}</FieldShell>
    </StaffGate>
  );
}
