import { TopNav } from '@/components/hospitality/TopNav';
import { GuestExperience } from '@/components/hospitality/GuestExperience';

export default async function TablePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cleanCode = decodeURIComponent(id).toUpperCase().slice(0, 12);
  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <TopNav />
      <GuestExperience initialTableCode={cleanCode} />
    </div>
  );
}
