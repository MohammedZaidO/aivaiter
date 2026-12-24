import { TopNav } from '@/components/hospitality/TopNav';
import { GuestExperience } from '@/components/hospitality/GuestExperience';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <TopNav />
      <GuestExperience />
    </div>
  );
}
