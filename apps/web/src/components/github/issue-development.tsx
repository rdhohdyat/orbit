'use client';

import { canManageRepositories } from '@orbit/contracts';
import type {
  GithubActivity,
  Issue,
  IssueDevelopment as Development,
  PullRequestActivity,
  PullRequestState,
  ReviewState,
} from '@orbit/contracts';
import { GitBranch } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CopyButton } from '@/components/copy-button';
import { DeniedReason } from '@/components/github/denied-reason';
import { ExternalLink } from '@/components/github/external-link';
import { LinkGithubButton } from '@/components/github/link-github-button';
import { LastSynced, SyncFailedAlert } from '@/components/github/sync-status';
import { QueryState } from '@/components/query-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { suggestBranchName } from '@/lib/branch-name';
import { useCurrentProject } from '@/lib/current-project';
import { useIssueDevelopment } from '@/lib/github';

const STATE_LABELS: Record<PullRequestState, string> = {
  draft: 'Draft',
  open: 'Terbuka',
  closed: 'Ditutup',
  merged: 'Digabung',
};

const REVIEW_LABELS: Record<ReviewState, string> = {
  approved: 'Disetujui',
  changes_requested: 'Perlu revisi',
};

/** Isi tab Development di panel issue. */
export function IssueDevelopment({ issue }: { issue: Issue }) {
  const development = useIssueDevelopment(issue.id);

  return (
    <QueryState query={development}>
      {({ connection, isRevoked, activity }) => {
        if (!connection) {
          return <NotConnected isRevoked={isRevoked} />;
        }
        return (
          <div className="space-y-6 text-sm">
            {connection.access === 'granted' ? (
              <div className="space-y-1">
                <ExternalLink href={connection.url}>{connection.fullName}</ExternalLink>
                <LastSynced connection={connection} />
              </div>
            ) : (
              <DeniedReason reason={connection.reason} />
            )}
            {connection.access === 'granted' && connection.hasSyncFailed && (
              <SyncFailedAlert hint="Owner atau Admin bisa menyinkronkan ulang di pengaturan proyek." />
            )}
            {connection.access === 'denied' && connection.reason === 'account_not_linked' && (
              <LinkGithubButton />
            )}
            <BranchSuggestion issue={issue} />
            {activity && <Activity activity={activity} code={issue.code} />}
          </div>
        );
      }}
    </QueryState>
  );
}

function NotConnected({ isRevoked }: { isRevoked: boolean }) {
  const { workspace, project, isReadOnly } = useCurrentProject();

  return (
    <div className="space-y-3 text-sm">
      <p>
        {isRevoked
          ? 'Koneksi terputus karena akses Orbit di GitHub dicabut.'
          : 'Proyek ini belum terhubung ke repositori GitHub.'}
      </p>
      {canManageRepositories(workspace.role) && !isReadOnly && (
        <Button asChild variant="outline">
          <Link href={`/w/${workspace.id}/p/${project.id}/settings`}>Buka pengaturan</Link>
        </Button>
      )}
    </div>
  );
}

function BranchSuggestion({ issue }: { issue: Issue }) {
  const name = suggestBranchName(issue);
  return (
    <div className="space-y-3 rounded-xl border px-4 py-3">
      <p className="font-mono text-xs break-all">{name}</p>
      <CopyButton
        variant="outline"
        label="Salin nama branch"
        icon={GitBranch}
        getText={() => name}
      />
    </div>
  );
}

interface ActivityProps {
  activity: NonNullable<Development['activity']>;
  code: string;
}

function Activity({ activity: { branches, commits, pullRequests }, code }: ActivityProps) {
  if (branches.length + commits.length + pullRequests.length === 0) {
    return (
      <p className="text-muted-foreground">
        Belum ada aktivitas. Sebutkan {code} di nama branch, pesan commit, atau judul pull request
        agar muncul di sini.
      </p>
    );
  }
  return (
    <>
      <ActivityList title="Pull request" items={pullRequests}>
        {(item) => <PullRequest pullRequest={item} />}
      </ActivityList>
      <ActivityList title="Branch" items={branches}>
        {(item) => <ExternalLink href={item.url}>{item.title}</ExternalLink>}
      </ActivityList>
      <ActivityList title="Commit terbaru" items={commits}>
        {(item) => (
          <div className="flex gap-3">
            <span className="shrink-0 font-mono text-xs leading-5 text-muted-foreground">
              {item.key.slice(0, 7)}
            </span>
            <ExternalLink href={item.url}>{item.title}</ExternalLink>
          </div>
        )}
      </ActivityList>
    </>
  );
}

interface ActivityListProps<T> {
  title: string;
  items: T[];
  children: (item: T) => ReactNode;
}

function ActivityList<T extends GithubActivity>({ title, items, children }: ActivityListProps<T>) {
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-label={title} className="space-y-3">
      <h3 className="font-semibold">{title}</h3>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.key}>{children(item)}</li>
        ))}
      </ul>
    </section>
  );
}

function PullRequest({ pullRequest }: { pullRequest: PullRequestActivity }) {
  const { key, title, url, state, reviewState, reviewers } = pullRequest;
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-3">
        <ExternalLink href={url} className="flex-1">
          #{key} {title}
        </ExternalLink>
        {reviewState && <Badge variant="outline">{REVIEW_LABELS[reviewState]}</Badge>}
        <Badge variant="secondary">{STATE_LABELS[state]}</Badge>
      </div>
      {reviewers.length > 0 && (
        <p className="text-muted-foreground">Diminta meninjau: {reviewers.join(', ')}</p>
      )}
    </div>
  );
}
