import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

interface NewIssue {
  title: string;
  /** Status akhir. Issue dipindahkan satu tahap demi satu tahap sampai ke sana. */
  status?: 'backlog' | 'todo' | 'in_progress' | 'review';
}

const STEPS = ['todo', 'in_progress', 'review'];

/** Membuat proyek sendiri lewat API agar tes tidak saling mengganggu. */
export async function createProjectWithIssues(page: Page, issues: NewIssue[]): Promise<string> {
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, {
      data,
      headers: { Origin: new URL(page.url()).origin },
    });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };

  const workspace = await post('/api/workspaces', { name: 'Tim Uji' });
  const projectsPath = `/api/workspaces/${workspace.id}/projects`;
  const project = await post(projectsPath, { key: 'UJI', name: 'Proyek Uji' });
  const issuesPath = `${projectsPath}/${project.id}/issues`;

  for (const { title, status = 'todo' } of issues) {
    let issue = await post(issuesPath, {
      type: 'task',
      title,
      status: status === 'backlog' ? 'backlog' : 'todo',
    });
    for (const toStatus of STEPS.slice(1, STEPS.indexOf(status) + 1)) {
      issue = await post(`${issuesPath}/${issue.id}/move`, { toStatus, version: issue.version });
    }
  }
  return `/w/${workspace.id}/p/${project.id}`;
}
