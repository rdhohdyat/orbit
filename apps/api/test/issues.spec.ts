import type { Issue, IssueStatus, IssueSummary, WorkspaceRole } from '@orbit/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DATABASE } from '../src/database/database.module.js';
import type { Database } from '../src/database/database.module.js';
import { issues } from '../src/database/schema/index.js';
import type { MailMessage } from '../src/modules/mail/mail.service.js';
import { createTestApp } from './create-test-app.js';
import type { TestApp } from './create-test-app.js';
import { createClient, signUp } from './test-client.js';
import type { TestClient } from './test-client.js';
import { createProject, createWorkspace, joinWorkspace } from './workspace-fixtures.js';

interface Board {
  workspaceId: string;
  projectUrl: string;
  issuesUrl: string;
}

describe('issue', () => {
  const mailbox: MailMessage[] = [];
  let app: TestApp;
  let db: Database;
  let owner: TestClient;

  beforeAll(async () => {
    app = await createTestApp({ mailbox });
    db = app.get<Database>(DATABASE);
    owner = createClient(app);
    await signUp(owner, mailbox);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createBoard(client = owner): Promise<Board> {
    const workspace = await createWorkspace(client);
    const project = await createProject(client, workspace.id, 'TOK');
    const projectUrl = `/api/workspaces/${workspace.id}/projects/${project.id}`;
    return { workspaceId: workspace.id, projectUrl, issuesUrl: `${projectUrl}/issues` };
  }

  async function addPerson(board: Board, role: WorkspaceRole, joinProject = true) {
    const client = createClient(app);
    const { email } = await signUp(client, mailbox);
    const userId = await joinWorkspace(db, board.workspaceId, email, role);
    if (joinProject) {
      await owner.put(`${board.projectUrl}/members/${userId}`).expect(204);
    }
    return { client, userId };
  }

  async function createIssue(board: Board, title: string, extra = {}, client = owner) {
    const response = await client
      .post(board.issuesUrl)
      .send({ type: 'task', title, status: 'todo', ...extra });
    expect(response.status, response.text).toBe(201);
    return response.body as Issue;
  }

  function move(
    board: Board,
    issue: { id: string; version: number },
    toStatus: string,
    extra = {},
  ) {
    return owner
      .post(`${board.issuesUrl}/${issue.id}/move`)
      .send({ toStatus, version: issue.version, ...extra });
  }

  /** Memindahkan lewat jalur normal sampai status yang diminta. */
  async function advance(board: Board, issue: Issue, target: IssueStatus): Promise<Issue> {
    let current = issue;
    for (const status of ['todo', 'in_progress', 'review', 'done'] as const) {
      if (current.status === target) {
        break;
      }
      if (status !== current.status) {
        const response = await move(board, current, status);
        expect(response.status, response.text).toBe(200);
        current = response.body as Issue;
      }
    }
    return current;
  }

  async function list(board: Board, query = '', client = owner): Promise<IssueSummary[]> {
    const response = await client.get(`${board.issuesUrl}${query}`);
    expect(response.status, response.text).toBe(200);
    return response.body as IssueSummary[];
  }

  async function titles(board: Board, query = ''): Promise<string[]> {
    return (await list(board, query)).map((issue) => issue.title);
  }

  function editable(issue: Issue) {
    return {
      type: issue.type,
      title: issue.title,
      priority: issue.priority,
      version: issue.version,
    };
  }

  describe('membuat dan mengubah', () => {
    it('membuat 20 issue bersamaan tanpa nomor kembar', async () => {
      const board = await createBoard();
      await Promise.all(
        Array.from({ length: 20 }, (_, index) => createIssue(board, `Issue ${index}`)),
      );
      const numbers = (await list(board)).map((issue) => issue.number);
      expect(numbers.toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: 20 }, (_, index) => index + 1),
      );
    });

    it('menyimpan semua isian dan membacanya lewat nomor', async () => {
      const board = await createBoard();
      const { userId } = await addPerson(board, 'member');
      const created = await createIssue(board, 'Tombol bayar', {
        type: 'bug',
        priority: 'high',
        assigneeId: userId,
        dueDate: '2026-12-31',
        labels: ['Frontend', 'frontend', 'Backend'],
        reproSteps: 'Klik dua kali',
      });

      expect(created).toMatchObject({
        code: 'TOK-1',
        version: 1,
        assignee: { id: userId },
        dueDate: '2026-12-31',
        labels: ['Backend', 'Frontend'],
        reproSteps: 'Klik dua kali',
      });
      const read = await owner.get(`${board.issuesUrl}/by-number/1`).expect(200);
      expect(read.body).toEqual(created);
      expect((await owner.get(`${board.projectUrl}/labels`)).body).toEqual(['Backend', 'Frontend']);
    });

    it('issue baru hanya boleh masuk Backlog atau Todo', async () => {
      const board = await createBoard();
      await owner
        .post(board.issuesUrl)
        .send({ type: 'task', title: 'Langsung selesai', status: 'done' })
        .expect(400);
      expect(await list(board)).toEqual([]);
    });

    it('U-07: menolak penanggung jawab di luar proyek dan mempertahankan data lama', async () => {
      const board = await createBoard();
      const { userId: insider } = await addPerson(board, 'member');
      const { userId: outsider } = await addPerson(board, 'member', false);
      const issue = await createIssue(board, 'Awal', { assigneeId: insider });

      const response = await owner
        .put(`${board.issuesUrl}/${issue.id}`)
        .send({ ...editable(issue), title: 'Baru', assigneeId: outsider });
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'ASSIGNEE_NOT_ALLOWED' });
      expect((await owner.get(`${board.issuesUrl}/by-number/1`)).body).toEqual(issue);
    });

    it('U-09: perubahan kedua pada versi yang sama mendapat 409', async () => {
      const board = await createBoard();
      const issue = await createIssue(board, 'Awal');
      const url = `${board.issuesUrl}/${issue.id}`;

      const responses = await Promise.all(
        ['Pertama', 'Kedua'].map((title) => owner.put(url).send({ ...editable(issue), title })),
      );
      expect(responses.map((response) => response.status).toSorted()).toEqual([200, 409]);

      const saved = responses.find((response) => response.status === 200)?.body as Issue;
      const rejected = responses.find((response) => response.status === 409);
      expect(rejected?.body).toMatchObject({ code: 'ISSUE_VERSION_CONFLICT' });
      expect((await owner.get(`${board.issuesUrl}/by-number/1`)).body).toEqual(saved);
      expect((await move(board, issue, 'in_progress')).status).toBe(409);
    });

    it('status tidak bisa diubah lewat form', async () => {
      const board = await createBoard();
      const issue = await createIssue(board, 'Awal');
      await owner
        .put(`${board.issuesUrl}/${issue.id}`)
        .send({ ...editable(issue), status: 'done' })
        .expect(400);
    });

    it('mengosongkan penanggung jawab saat ia keluar dari proyek', async () => {
      const board = await createBoard();
      const { userId } = await addPerson(board, 'member');
      const issue = await createIssue(board, 'Awal', { assigneeId: userId });

      await owner.delete(`${board.projectUrl}/members/${userId}`).expect(204);
      expect(await list(board)).toMatchObject([{ assignee: null, version: issue.version + 1 }]);
    });
  });

  describe('akses', () => {
    it('orang luar tidak bisa membaca atau mengubah issue', async () => {
      const board = await createBoard();
      const issue = await createIssue(board, 'Rahasia');
      const { client: notInProject } = await addPerson(board, 'member', false);
      const stranger = createClient(app);
      await signUp(stranger, mailbox);
      const strangerBoard = await createBoard(stranger);

      for (const client of [notInProject, stranger]) {
        const url = `${board.issuesUrl}/${issue.id}`;
        await client.get(board.issuesUrl).expect(404);
        await client.get(`${board.issuesUrl}/by-number/1`).expect(404);
        await client.get(`${url}/transitions`).expect(404);
        await client.put(url).send(editable(issue)).expect(404);
        await client.post(`${url}/move`).send({ toStatus: 'in_progress', version: 1 }).expect(404);
        await client.delete(url).expect(404);
      }

      // ID issue asing dipasangkan dengan proyek milik sendiri.
      const mixed = `${strangerBoard.issuesUrl}/${issue.id}`;
      await stranger.get(`${mixed}/transitions`).expect(404);
      await stranger.put(mixed).send(editable(issue)).expect(404);
      await stranger
        .post(`${mixed}/move`)
        .send({ toStatus: 'in_progress', version: 1 })
        .expect(404);
      await stranger.delete(mixed).expect(404);
      expect((await owner.get(`${board.issuesUrl}/by-number/1`)).body).toEqual(issue);
    });

    it('Member hanya bisa menghapus issue buatannya', async () => {
      const board = await createBoard();
      const { client: member } = await addPerson(board, 'member');
      const theirs = await createIssue(board, 'Buatan Owner');
      const mine = await createIssue(board, 'Buatan Member', {}, member);

      await member.delete(`${board.issuesUrl}/${theirs.id}`).expect(403);
      await member.delete(`${board.issuesUrl}/${mine.id}`).expect(204);
      expect(await titles(board)).toEqual(['Buatan Owner']);
      await owner.get(`${board.issuesUrl}/by-number/${mine.number}`).expect(404);
      expect(await createIssue(board, 'Berikutnya')).toMatchObject({ code: 'TOK-3' });
    });

    it('issue di proyek arsip hanya bisa dibaca', async () => {
      const board = await createBoard();
      const issue = await createIssue(board, 'Lama');
      await owner.post(`${board.projectUrl}/archive`).expect(200);

      const url = `${board.issuesUrl}/${issue.id}`;
      for (const response of [
        await owner.post(board.issuesUrl).send({ type: 'task', title: 'Baru' }),
        await owner.put(url).send(editable(issue)),
        await move(board, issue, 'in_progress'),
        await owner.delete(url),
      ]) {
        expect(response.status).toBe(409);
        expect(response.body).toMatchObject({ code: 'PROJECT_ARCHIVED' });
      }
      expect(await titles(board)).toEqual(['Lama']);
    });

    it('pencarian hanya mencakup proyek yang boleh dilihat', async () => {
      const board = await createBoard();
      await createIssue(board, 'Pembayaran gagal');
      const { client: member } = await addPerson(board, 'member');
      const { client: notInProject } = await addPerson(board, 'member', false);
      const url = `/api/workspaces/${board.workspaceId}/issue-search?search=`;

      expect((await member.get(`${url}bayar`)).body).toMatchObject([{ code: 'TOK-1' }]);
      expect((await member.get(`${url}tok-1`)).body).toMatchObject([{ code: 'TOK-1' }]);
      expect((await notInProject.get(`${url}bayar`).expect(200)).body).toEqual([]);
    });
  });

  describe('memindahkan kartu', () => {
    it('U-08: menaruh kartu di antara dua kartu', async () => {
      const board = await createBoard();
      const first = await advance(board, await createIssue(board, 'Atas'), 'review');
      const last = await advance(board, await createIssue(board, 'Bawah'), 'review');
      const card = await advance(board, await createIssue(board, 'Tengah'), 'in_progress');

      const response = await move(board, card, 'review', {
        beforeIssueId: first.id,
        afterIssueId: last.id,
      });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ status: 'review', version: card.version + 1 });
      expect(await titles(board, '?status=review')).toEqual(['Atas', 'Tengah', 'Bawah']);
    });

    it('urutan tetap benar setelah berkali-kali disisipkan di celah yang sama', async () => {
      const board = await createBoard();
      const top = await createIssue(board, 'Atas');
      let left = await createIssue(board, 'A');
      let right = await createIssue(board, 'B');

      for (let index = 0; index < 30; index += 1) {
        const response = await move(board, right, 'todo', {
          beforeIssueId: top.id,
          afterIssueId: left.id,
        });
        expect(response.status).toBe(200);
        [left, right] = [response.body as Issue, left];
        expect(await titles(board)).toEqual(['Atas', left.title, right.title]);
      }
    });

    it('U-14: menolak melompat dari Todo ke Done', async () => {
      const board = await createBoard();
      const issue = await createIssue(board, 'Awal');

      const response = await move(board, issue, 'done');
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'TRANSITION_NOT_ALLOWED' });
      expect((await owner.get(`${board.issuesUrl}/by-number/1`)).body).toEqual(issue);
      expect((await owner.get(`${board.issuesUrl}/${issue.id}/transitions`)).body).toEqual([]);
    });

    it('mencatat riwayat dan mewajibkan alasan saat dikembalikan', async () => {
      const board = await createBoard();
      const issue = await advance(board, await createIssue(board, 'Awal'), 'review');

      const refused = await move(board, issue, 'in_progress', { reason: '  ' });
      expect(refused.status).toBe(400);
      expect(refused.body).toMatchObject({ code: 'REASON_REQUIRED' });
      expect((await move(board, issue, 'in_progress', { reason: 'Masih gagal' })).status).toBe(200);

      const history = await owner.get(`${board.issuesUrl}/${issue.id}/transitions`).expect(200);
      expect(history.body).toMatchObject([
        { fromStatus: 'review', toStatus: 'in_progress', reason: 'Masih gagal' },
        { fromStatus: 'in_progress', toStatus: 'review' },
        { fromStatus: 'todo', toStatus: 'in_progress' },
      ]);
    });

    it('menolak tetangga yang tidak berada di kolom tujuan', async () => {
      const board = await createBoard();
      const issue = await createIssue(board, 'Awal');
      const neighbor = await createIssue(board, 'Tetangga');

      const response = await move(board, issue, 'in_progress', { beforeIssueId: neighbor.id });
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'BOARD_CHANGED' });
      expect(await titles(board, '?status=todo')).toEqual(['Awal', 'Tetangga']);
    });
  });

  it('menyaring daftar', async () => {
    const board = await createBoard();
    const { userId } = await addPerson(board, 'member');
    await createIssue(board, 'Bug', { type: 'bug', priority: 'urgent', labels: ['UI'] });
    await createIssue(board, 'Tugas', { status: 'backlog', assigneeId: userId });
    await createIssue(board, 'Terlambat', { dueDate: '2020-01-01' });
    const done = await createIssue(board, 'Selesai', { dueDate: '2020-01-01' });
    await db.update(issues).set({ status: 'done' }).where(eq(issues.id, done.id));

    expect(await titles(board, '?type=bug')).toEqual(['Bug']);
    expect(await titles(board, '?priority=urgent')).toEqual(['Bug']);
    expect(await titles(board, '?label=ui')).toEqual(['Bug']);
    expect(await titles(board, '?status=backlog')).toEqual(['Tugas']);
    expect(await titles(board, `?assignee=${userId}`)).toEqual(['Tugas']);
    expect(await titles(board, '?assignee=none&type=task')).toEqual(['Terlambat', 'Selesai']);
    expect(await titles(board, '?due=overdue')).toEqual(['Terlambat']);
    expect(await titles(board, '?due=next_7_days')).toEqual([]);
    expect(await titles(board, '?search=tok-3')).toEqual(['Terlambat']);
    await owner.get(`${board.issuesUrl}?type=salah`).expect(400);
  });
});
