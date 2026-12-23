'use client';

import { canManageWorkspace } from '@orbit/contracts';
import { CircleUserRound, FolderKanban, Folders, LayoutGrid, Settings, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { OrbitLogo } from '@/components/orbit-logo';
import { UserMenu } from '@/components/workspace/user-menu';
import { useCurrentWorkspace } from '@/lib/current-workspace';
import { WorkspaceSwitcher } from '@/components/workspace/workspace-switcher';
import { useMyIssues } from '@/lib/dashboard';
import { DEFAULT_PROJECTS_QUERY, useProjects } from '@/lib/projects';
import { cn } from '@/lib/utils';

export function Sidebar() {
  const workspace = useCurrentWorkspace();
  const projects = useProjects(workspace.id, DEFAULT_PROJECTS_QUERY);
  const myIssues = useMyIssues('open');
  const base = `/w/${workspace.id}`;

  return (
    <div className="flex h-full flex-col gap-6 p-3.5">
      <Link href="/" aria-label="Orbit, daftar workspace" className="px-2 pt-1.5">
        <OrbitLogo />
      </Link>
      <WorkspaceSwitcher />
      <nav
        aria-label="Menu workspace"
        className="-mx-1 min-h-0 flex-1 space-y-6 overflow-y-auto px-1"
      >
        <ul className="space-y-1">
          <NavItem href={base} icon={LayoutGrid} label="Dashboard" />
          <NavItem
            href={`${base}/my-issues`}
            icon={CircleUserRound}
            label="Issue saya"
            count={myIssues.data?.length}
          />
          <NavItem href={`${base}/projects`} icon={Folders} label="Semua proyek" />
          <NavItem href={`${base}/members`} icon={Users} label="Anggota" />
          {canManageWorkspace(workspace.role) && (
            <NavItem href={`${base}/settings`} icon={Settings} label="Pengaturan" />
          )}
        </ul>
        {projects.data && projects.data.items.length > 0 && (
          <div className="space-y-2">
            <h2 className="px-2.5 text-xs font-medium text-muted-foreground">Proyek</h2>
            <ul className="space-y-1">
              {projects.data.items.map((project) => (
                <NavItem
                  key={project.id}
                  href={`${base}/p/${project.id}`}
                  icon={FolderKanban}
                  label={project.name}
                  includesChildren
                />
              ))}
            </ul>
          </div>
        )}
      </nav>
      <UserMenu />
    </div>
  );
}

interface NavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  /** Jumlah yang masih menunggu. Nol tidak ditampilkan. */
  count?: number;
  /** Tetap ditandai aktif saat halaman di bawahnya dibuka. */
  includesChildren?: boolean;
}

function NavItem({ href, icon: Icon, label, count = 0, includesChildren = false }: NavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || (includesChildren && pathname.startsWith(`${href}/`));

  return (
    <li>
      <Link
        href={href}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-sidebar-foreground outline-none hover:bg-sidebar-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50',
          isActive && 'bg-sidebar-accent text-sidebar-accent-foreground',
        )}
      >
        <Icon aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
        {count > 0 && (
          <span className="ml-auto rounded-md bg-sidebar-accent px-1.5 text-xs leading-5">
            {count}
            <span className="sr-only"> belum selesai</span>
          </span>
        )}
      </Link>
    </li>
  );
}
