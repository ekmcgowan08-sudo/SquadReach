import { GuestLive } from '@/components/live/guest';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Play along', robots: { index: false, follow: false } };

/* /v — ministry time for a visitor without the app: the code on the room
   screen and a first name, nothing else. ?c= fills the code in. */
export default async function GuestPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col gap-4 bg-bg px-4 py-6">
      <GuestLive initialCode={(c ?? '').slice(0, 16)} />
    </main>
  );
}
