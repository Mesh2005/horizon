import '@/styles/print.css';
import { StaffGate } from '@/components/staff/Staff';

export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <StaffGate appName="Horizon Office" subtitle="Receipts and agreements." redirectField>{children}</StaffGate>;
}
