import { z } from 'zod';

interface ActivitySource {
  /** ID pengguna GitHub yang melakukannya. */
  actorId: number | null;
  /** Waktu kejadian di GitHub. Jika null, waktu terima yang dipakai. */
  occurredAt: string | null;
  /** Diantrekan lagi oleh sinkron ulang, jadi hanya memperbarui informasi. */
  isReplayed?: boolean;
}

/** Pesan tentang kode dan PR di satu repositori. */
export type ActivityPayload = ActivitySource &
  (
    | { type: 'push'; branch: string; commits: PushedCommit[] }
    | { type: 'pull_request'; number: number; action: string | null }
    | { type: 'pull_request_review'; number: number; requestsChanges: boolean }
    | { type: 'check_run'; headSha: string }
  );

/** Bagian pesan yang disimpan untuk worker. Sisanya langsung dibuang. */
export type WebhookPayload = ActivityPayload | { type: 'installation' };

export interface PushedCommit {
  sha: string;
  /** Baris pertama pesan commit. */
  title: string;
  url: string;
  committedAt: string;
  /** false jika commit ini sudah pernah dikirim lewat branch lain. */
  isNew: boolean;
}

export interface WebhookActivity {
  action: string | null;
  installationId: number | null;
  repositoryId: number | null;
  /** null jika tidak ada yang perlu dikerjakan worker. */
  payload: WebhookPayload | null;
}

const BRANCH_PREFIX = 'refs/heads/';

const commonSchema = z.object({
  action: z.string().optional(),
  installation: z.object({ id: z.number() }).optional(),
  repository: z.object({ id: z.number() }).optional(),
  sender: z.object({ id: z.number() }).optional(),
});

const pushSchema = z.object({
  // Hanya pada push, waktu ini berupa detik sejak 1970.
  repository: z.object({ pushed_at: z.number().nullish().catch(null) }).optional(),
  ref: z.string(),
  deleted: z.boolean(),
  commits: z.array(
    z.object({
      id: z.string(),
      message: z.string(),
      url: z.url(),
      timestamp: z.string(),
      distinct: z.boolean(),
    }),
  ),
});

/** Waktu yang bentuknya tidak dikenal dianggap kosong, bukan kesalahan. */
const timeSchema = z.iso.datetime({ offset: true }).nullish().catch(null);

const pullRequestSchema = z.object({
  number: z.number(),
  pull_request: z.object({ updated_at: timeSchema }).optional(),
});

const reviewSchema = z.object({
  pull_request: z.object({ number: z.number() }),
  review: z.object({ state: z.string().optional(), submitted_at: timeSchema }),
});

const checkRunSchema = z.object({ check_run: z.object({ head_sha: z.string() }) });

/** Event yang diminta dari GitHub. Event lain tidak disimpan. */
const KNOWN_EVENTS = new Set([
  'push',
  'pull_request',
  'pull_request_review',
  'check_run',
  'installation',
  'installation_repositories',
]);

/** Mengembalikan undefined untuk event yang tidak dikenal, misalnya `ping`. */
export function readWebhook(event: string, body: unknown): WebhookActivity | undefined {
  if (!KNOWN_EVENTS.has(event)) {
    return undefined;
  }
  const { action = null, installation, repository, sender } = commonSchema.parse(body);
  return {
    action,
    installationId: installation?.id ?? null,
    repositoryId: repository?.id ?? null,
    payload: readPayload(event, body, { action, actorId: sender?.id ?? null }),
  };
}

function readPayload(
  event: string,
  body: unknown,
  { action, actorId }: { action: string | null; actorId: number | null },
): WebhookPayload | null {
  switch (event) {
    case 'push':
      return readPush(body, actorId);
    case 'pull_request': {
      const { number, pull_request } = pullRequestSchema.parse(body);
      const occurredAt = pull_request?.updated_at ?? null;
      return { type: 'pull_request', number, action, actorId, occurredAt };
    }
    case 'pull_request_review': {
      const { pull_request, review } = reviewSchema.parse(body);
      return {
        type: 'pull_request_review',
        number: pull_request.number,
        requestsChanges:
          action === 'submitted' && review.state?.toLowerCase() === 'changes_requested',
        actorId,
        occurredAt: review.submitted_at ?? null,
      };
    }
    case 'installation':
    case 'installation_repositories':
      return { type: 'installation' };
    case 'check_run': {
      const { head_sha: headSha } = checkRunSchema.parse(body).check_run;
      return { type: 'check_run', headSha, actorId, occurredAt: null };
    }
    default:
      return null;
  }
}

function readPush(body: unknown, actorId: number | null): WebhookPayload | null {
  const { ref, deleted, commits, repository } = pushSchema.parse(body);
  // Tag juga dikirim sebagai push. Branch yang dihapus tidak membawa hal baru.
  if (deleted || !ref.startsWith(BRANCH_PREFIX)) {
    return null;
  }
  return {
    type: 'push',
    actorId,
    occurredAt: repository?.pushed_at ? new Date(repository.pushed_at * 1000).toISOString() : null,
    branch: ref.slice(BRANCH_PREFIX.length),
    commits: commits.map((commit) => ({
      sha: commit.id,
      title: commit.message.split('\n', 1)[0] ?? '',
      url: commit.url,
      committedAt: commit.timestamp,
      isNew: commit.distinct,
    })),
  };
}
