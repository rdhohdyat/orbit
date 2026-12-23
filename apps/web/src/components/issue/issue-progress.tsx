interface IssueProgressProps {
  issueCount: number;
  doneCount: number;
}

/** Bilah kemajuan untuk sprint dan proyek. */
export function IssueProgress({ issueCount, doneCount }: IssueProgressProps) {
  if (issueCount === 0) {
    return <span className="text-sm text-muted-foreground">Belum ada issue</span>;
  }

  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground">
      <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-primary/20">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${(doneCount / issueCount) * 100}%` }}
        />
      </span>
      {doneCount} dari {issueCount} selesai
    </span>
  );
}
