import { randomUUID } from 'node:crypto';
import type {
  IssuePriority,
  IssueStatus,
  IssueType,
  SprintStatus,
  WorkspaceRole,
} from '@orbit/contracts';
import { inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { loadEnvFile } from '../config/load-env-file.js';
import { hashPassword } from '../modules/users/password-hasher.js';
import {
  issueLabels,
  issues,
  labels,
  projectMembers,
  projects,
  sprintIssues,
  sprints,
  users,
  workspaceMembers,
  workspaces,
} from './schema/index.js';

/**
 * Mengisi database lokal dengan data demo. Menjalankannya lagi mengembalikan
 * kedua workspace demo ke keadaan awal tanpa menyentuh data lain.
 */
const DEMO_PASSWORD = 'orbit-demo';
const STUDIO_PAGI = '10000000-0000-4000-8000-000000000001';
const KOPI_SENJA = '10000000-0000-4000-8000-000000000002';
const TOKO_ONLINE = '20000000-0000-4000-8000-000000000001';
const APLIKASI_KASIR = '20000000-0000-4000-8000-000000000002';
const MENU_DIGITAL = '20000000-0000-4000-8000-000000000003';

const PEOPLE = [
  { name: 'Rani Dewi', email: 'rani@orbit.test' },
  { name: 'Dimas Putra', email: 'dimas@orbit.test' },
  { name: 'Budi Santoso', email: 'budi@orbit.test' },
  { name: 'Sari Lestari', email: 'sari@orbit.test' },
] as const;

type Email = (typeof PEOPLE)[number]['email'];

interface DemoIssue {
  type: IssueType;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  label: string;
  assignee?: Email;
  /** Jarak dari hari ini. Angka negatif berarti terlambat. */
  dueDay?: number;
}

const TOKO_ONLINE_ISSUES: DemoIssue[] = [
  {
    type: 'task',
    title: 'Siapkan environment staging',
    status: 'done',
    priority: 'medium',
    label: 'DevOps',
    assignee: 'budi@orbit.test',
  },
  {
    type: 'bug',
    title: 'Tombol bayar tetap aktif setelah diklik',
    dueDay: 2,
    status: 'review',
    priority: 'urgent',
    label: 'Frontend',
    assignee: 'budi@orbit.test',
  },
  {
    type: 'task',
    title: 'Integrasi API ongkos kirim',
    status: 'review',
    priority: 'high',
    label: 'Backend',
    assignee: 'sari@orbit.test',
  },
  {
    type: 'feature',
    title: 'Validasi stok sebelum checkout',
    dueDay: -2,
    status: 'in_progress',
    priority: 'high',
    label: 'Backend',
    assignee: 'budi@orbit.test',
  },
  {
    type: 'feature',
    title: 'Tambah pilihan metode pembayaran',
    dueDay: 5,
    status: 'todo',
    priority: 'high',
    label: 'Frontend',
    assignee: 'sari@orbit.test',
  },
  {
    type: 'task',
    title: 'Buat endpoint riwayat transaksi',
    status: 'todo',
    priority: 'medium',
    label: 'Backend',
  },
  {
    type: 'bug',
    title: 'Perbaiki tampilan keranjang di layar kecil',
    status: 'backlog',
    priority: 'low',
    label: 'Frontend',
  },
  {
    type: 'feature',
    title: 'Kirim struk lewat email',
    status: 'backlog',
    priority: 'medium',
    label: 'Backend',
  },
  {
    type: 'feature',
    title: 'Halaman katalog produk',
    status: 'done',
    priority: 'high',
    label: 'Frontend',
    assignee: 'sari@orbit.test',
  },
  {
    type: 'feature',
    title: 'Pencarian produk',
    status: 'done',
    priority: 'medium',
    label: 'Backend',
    assignee: 'budi@orbit.test',
  },
];

interface DemoSprint {
  name: string;
  goal: string;
  status: SprintStatus;
  /** Jarak dari hari ini, agar sprint demo selalu terlihat sedang berjalan. */
  startDay: number;
  endDay: number;
  /** Nomor issue di TOKO_ONLINE_ISSUES. */
  initial: number[];
  added: number[];
}

const TOKO_ONLINE_SPRINTS: DemoSprint[] = [
  {
    name: 'Katalog awal',
    goal: 'Pembeli bisa menemukan produk.',
    status: 'closed',
    startDay: -19,
    endDay: -6,
    initial: [8, 9, 10],
    added: [],
  },
  {
    name: 'Checkout stabil',
    goal: 'Pembeli bisa membayar tanpa kendala.',
    status: 'active',
    startDay: -5,
    endDay: 8,
    initial: [1, 2, 3, 4, 5],
    added: [6],
  },
  {
    name: 'Nyaman di ponsel',
    goal: 'Belanja lewat ponsel terasa mudah.',
    status: 'planned',
    startDay: 9,
    endDay: 22,
    initial: [7],
    added: [],
  },
];

function daysFromToday(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getLocalDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL belum diisi. Salin .env.example menjadi .env.');
  }
  // Password demo tertulis di repo publik, jadi jangan pernah masuk ke server.
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
  if (process.env.NODE_ENV === 'production' || !isLocal) {
    throw new Error('Data demo hanya boleh dipakai di database lokal.');
  }
  return url;
}

async function seed(): Promise<void> {
  loadEnvFile();
  const db = drizzle(getLocalDatabaseUrl());

  try {
    const passwordHash = await hashPassword(DEMO_PASSWORD);

    await db.transaction(async (tx) => {
      const ids = new Map<string, string>();
      for (const person of PEOPLE) {
        const account = { ...person, passwordHash, emailVerifiedAt: new Date() };
        const [user] = await tx
          .insert(users)
          .values(account)
          .onConflictDoUpdate({ target: users.email, set: account })
          .returning({ id: users.id });
        if (user) {
          ids.set(person.email, user.id);
        }
      }
      const idOf = (email: Email): string => {
        const id = ids.get(email);
        if (!id) {
          throw new Error(`Akun ${email} gagal dibuat`);
        }
        return id;
      };

      await tx.delete(workspaces).where(inArray(workspaces.id, [STUDIO_PAGI, KOPI_SENJA]));
      await tx.insert(workspaces).values([
        { id: STUDIO_PAGI, name: 'Studio Pagi' },
        { id: KOPI_SENJA, name: 'Kopi Senja' },
      ]);

      const memberships: [string, Email, WorkspaceRole][] = [
        [STUDIO_PAGI, 'rani@orbit.test', 'owner'],
        [STUDIO_PAGI, 'dimas@orbit.test', 'admin'],
        [STUDIO_PAGI, 'budi@orbit.test', 'member'],
        [STUDIO_PAGI, 'sari@orbit.test', 'member'],
        // Budi punya peran berbeda di workspace lain.
        [KOPI_SENJA, 'budi@orbit.test', 'owner'],
      ];
      await tx.insert(workspaceMembers).values(
        memberships.map(([workspaceId, email, role]) => ({
          workspaceId,
          userId: idOf(email),
          role,
        })),
      );

      await tx.insert(projects).values([
        {
          id: TOKO_ONLINE,
          workspaceId: STUDIO_PAGI,
          key: 'TOK',
          name: 'Toko Online',
          description: 'Situs belanja dengan pembayaran dan ongkos kirim.',
          status: 'in_progress',
          nextIssueNumber: TOKO_ONLINE_ISSUES.length + 1,
        },
        {
          id: APLIKASI_KASIR,
          workspaceId: STUDIO_PAGI,
          key: 'KSR',
          name: 'Aplikasi Kasir',
          description: 'Kasir untuk toko fisik. Tidak diikuti Budi dan Sari.',
        },
        { id: MENU_DIGITAL, workspaceId: KOPI_SENJA, key: 'MENU', name: 'Menu Digital' },
      ]);
      await tx.insert(projectMembers).values(
        (['budi@orbit.test', 'sari@orbit.test'] as const).map((email) => ({
          projectId: TOKO_ONLINE,
          workspaceId: STUDIO_PAGI,
          userId: idOf(email),
        })),
      );

      const labelIds = new Map<string, string>();
      for (const name of new Set(TOKO_ONLINE_ISSUES.map((issue) => issue.label))) {
        const id = randomUUID();
        await tx.insert(labels).values({ id, projectId: TOKO_ONLINE, name });
        labelIds.set(name, id);
      }
      const issueIds: string[] = [];
      for (const [index, { label, assignee, dueDay, ...fields }] of TOKO_ONLINE_ISSUES.entries()) {
        const issueId = randomUUID();
        issueIds.push(issueId);
        await tx.insert(issues).values({
          ...fields,
          id: issueId,
          projectId: TOKO_ONLINE,
          number: index + 1,
          position: (index + 1) * 1000,
          creatorId: idOf('dimas@orbit.test'),
          assigneeId: assignee ? idOf(assignee) : null,
          dueDate: dueDay === undefined ? null : toDateOnly(daysFromToday(dueDay)),
        });
        const labelId = labelIds.get(label);
        if (labelId) {
          await tx.insert(issueLabels).values({ issueId, labelId, projectId: TOKO_ONLINE });
        }
      }

      for (const { name, goal, status, startDay, endDay, initial, added } of TOKO_ONLINE_SPRINTS) {
        const sprintId = randomUUID();
        const closedAt = status === 'closed' ? daysFromToday(endDay) : null;
        await tx.insert(sprints).values({
          id: sprintId,
          projectId: TOKO_ONLINE,
          name,
          goal,
          status,
          startDate: toDateOnly(daysFromToday(startDay)),
          endDate: toDateOnly(daysFromToday(endDay)),
          startedAt: status === 'planned' ? null : daysFromToday(startDay),
          closedAt,
        });
        for (const number of [...initial, ...added]) {
          const issue = TOKO_ONLINE_ISSUES[number - 1];
          const issueId = issueIds[number - 1];
          if (!issue || !issueId) {
            throw new Error(`Issue demo nomor ${number} tidak ada`);
          }
          await tx.insert(sprintIssues).values({
            sprintId,
            issueId,
            projectId: TOKO_ONLINE,
            scope: added.includes(number) ? 'added' : 'initial',
            // Hasil akhir hanya ada setelah sprint ditutup.
            ...(closedAt && {
              releasedAt: closedAt,
              finalStatus: issue.status === 'done' ? 'done' : 'in_progress',
              issueCodeSnapshot: `TOK-${number}`,
              issueTitleSnapshot: issue.title,
            }),
          });
        }
      }
    });
  } finally {
    await db.$client.end();
  }

  console.log(`Data demo siap. Password semua akun: ${DEMO_PASSWORD}`);
  for (const { name, email } of PEOPLE) {
    console.log(`- ${email} (${name})`);
  }
}

try {
  await seed();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
