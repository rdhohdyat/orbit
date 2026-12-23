'use client';

import type { SprintReport as Report } from '@orbit/contracts';
import { StatusBadge } from '@/components/issue/issue-badges';
import { QueryState } from '@/components/query-state';
import { SprintStatusBadge } from '@/components/sprint/sprint-status-badge';
import { TextLink } from '@/components/text-link';
import { useProjectHref } from '@/lib/current-project';
import { formatDateRange } from '@/lib/dates';
import { SPRINT_SCOPE_LABELS } from '@/lib/labels';
import { useSprintReport } from '@/lib/sprints';

export function SprintReport({ sprintId }: { sprintId: string }) {
  const report = useSprintReport(sprintId);

  return (
    <div className="space-y-6">
      <p className="text-sm">
        <TextLink href={useProjectHref('reports')}>Semua laporan</TextLink>
      </p>
      <QueryState query={report}>{(data) => <ReportContent report={data} />}</QueryState>
    </div>
  );
}

function ReportContent({ report }: { report: Report }) {
  const { sprint, issues } = report;
  const isClosed = sprint.status === 'closed';

  return (
    <>
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-semibold tracking-tight">{sprint.name}</h2>
          <SprintStatusBadge status={sprint.status} />
        </div>
        {sprint.goal && <p className="text-sm">{sprint.goal}</p>}
        <p className="text-sm text-muted-foreground">
          {formatDateRange(sprint.startDate, sprint.endDate)}
        </p>
        {!isClosed && (
          <p className="text-sm text-muted-foreground">
            Angka ini sementara. Hasilnya dikunci saat sprint ditutup.
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Rencana awal" value={report.initialCount} />
        <Stat label="Tambahan" value={report.addedCount} />
        <Stat label="Selesai" value={report.doneCount} />
        <Stat
          label={isClosed ? 'Kembali ke Backlog' : 'Belum selesai'}
          value={report.unfinishedCount}
        />
      </dl>
      {issues.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted text-muted-foreground">
              <tr className="whitespace-nowrap *:px-3 *:py-2.5 *:font-medium">
                <th scope="col">Kode</th>
                <th scope="col" className="w-full">
                  Judul
                </th>
                <th scope="col">Cakupan</th>
                <th scope="col">{isClosed ? 'Status akhir' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {issues.map((issue) => (
                <tr key={issue.code} className="whitespace-nowrap *:px-3 *:py-2.5">
                  <td className="text-muted-foreground">{issue.code}</td>
                  <td className="min-w-40 font-medium whitespace-normal">{issue.title}</td>
                  <td>{SPRINT_SCOPE_LABELS[issue.scope]}</td>
                  <td>
                    <StatusBadge status={issue.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sprint ini tidak berisi issue.</p>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse rounded-xl border px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}
