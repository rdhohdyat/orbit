import { SystemStatus } from '@/components/system-status';

export default function StatusPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 text-sm">
      <h1 className="text-2xl font-semibold tracking-tight">Orbit</h1>
      <section aria-labelledby="status-heading" className="rounded-xl border p-5">
        <h2 id="status-heading" className="mb-4 text-base font-semibold">
          Status sistem
        </h2>
        <SystemStatus />
      </section>
    </main>
  );
}
