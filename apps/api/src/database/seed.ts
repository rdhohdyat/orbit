import { randomUUID } from 'node:crypto';
import type { IssuePriority, IssueStatus, IssueType, WorkspaceRole } from '@orbit/contracts';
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
    status: 'in_progress',
    priority: 'high',
    label: 'Backend',
    assignee: 'budi@orbit.test',
  },
  {
    type: 'feature',
    title: 'Tambah pilihan metode pembayaran',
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
];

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
      for (const [index, { label, assignee, ...fields }] of TOKO_ONLINE_ISSUES.entries()) {
        const issueId = randomUUID();
        await tx.insert(issues).values({
          ...fields,
          id: issueId,
          projectId: TOKO_ONLINE,
          number: index + 1,
          position: (index + 1) * 1000,
          creatorId: idOf('dimas@orbit.test'),
          assigneeId: assignee ? idOf(assignee) : null,
        });
        const labelId = labelIds.get(label);
        if (labelId) {
          await tx.insert(issueLabels).values({ issueId, labelId, projectId: TOKO_ONLINE });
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
