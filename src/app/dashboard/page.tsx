import { TopNav } from '@/components/hospitality/TopNav';
import { OpsDashboard } from '@/components/hospitality/OpsDashboard';

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <TopNav />
      <OpsDashboard />
    </div>
  );
}
