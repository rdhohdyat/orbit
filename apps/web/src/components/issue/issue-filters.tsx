'use client';

import {
  issuePrioritySchema,
  issueStatusSchema,
  issueTypeSchema,
  listIssuesQuerySchema,
} from '@orbit/contracts';
import type { ListIssuesQuery } from '@orbit/contracts';
import { ListFilter } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAssignees, useLabels } from '@/lib/issues';
import { ISSUE_PRIORITY_LABELS, ISSUE_STATUS_LABELS, ISSUE_TYPE_LABELS } from '@/lib/labels';

interface IssueFiltersProps {
  filters: ListIssuesQuery;
  onChange: (filters: ListIssuesQuery) => void;
  /** Di papan, status sudah terlihat sebagai kolom. */
  hasStatus: boolean;
}

export function IssueFilters({ filters, onChange, hasStatus }: IssueFiltersProps) {
  const { data: assignees = [] } = useAssignees();
  const { data: labels = [] } = useLabels();
  const searchRef = useRef<HTMLInputElement>(null);

  const activeCount = [
    filters.type,
    filters.priority,
    filters.assignee,
    filters.label,
    filters.due,
    hasStatus && filters.status,
  ].filter(Boolean).length;
  const [isOpen, setIsOpen] = useState(activeCount > 0);

  // Mengikuti URL, misalnya saat pengguna menekan tombol kembali di browser.
  useEffect(() => {
    if (searchRef.current) {
      searchRef.current.value = filters.search;
    }
  }, [filters.search]);

  function setFilter(name: keyof ListIssuesQuery, value: string) {
    onChange(listIssuesQuerySchema.parse({ ...filters, [name]: value || undefined }));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        role="search"
        className="min-w-44 flex-1 sm:max-w-64"
        onSubmit={(event) => {
          event.preventDefault();
          setFilter('search', searchRef.current?.value ?? '');
        }}
      >
        <Input
          ref={searchRef}
          type="search"
          aria-label="Cari di proyek ini"
          placeholder="Kode atau judul, lalu Enter"
          maxLength={200}
          className="h-9"
        />
      </form>
      <Button variant="outline" size="lg" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <ListFilter aria-hidden />
        Filter{activeCount > 0 && ` (${activeCount})`}
      </Button>
      {(activeCount > 0 || filters.search) && (
        <Button variant="ghost" size="lg" onClick={() => onChange(listIssuesQuerySchema.parse({}))}>
          Hapus filter
        </Button>
      )}
      {isOpen && (
        <div className="flex w-full flex-wrap gap-2">
          {hasStatus && (
            <FilterSelect
              label="Status"
              value={filters.status}
              options={issueStatusSchema.options.map((value) => [
                value,
                ISSUE_STATUS_LABELS[value],
              ])}
              onChange={(value) => setFilter('status', value)}
            />
          )}
          <FilterSelect
            label="Jenis"
            value={filters.type}
            options={issueTypeSchema.options.map((value) => [value, ISSUE_TYPE_LABELS[value]])}
            onChange={(value) => setFilter('type', value)}
          />
          <FilterSelect
            label="Prioritas"
            value={filters.priority}
            options={issuePrioritySchema.options.map((value) => [
              value,
              ISSUE_PRIORITY_LABELS[value],
            ])}
            onChange={(value) => setFilter('priority', value)}
          />
          <FilterSelect
            label="Penanggung jawab"
            value={filters.assignee}
            options={[
              ['none', 'Belum ditugaskan'],
              ...assignees.map((person): [string, string] => [person.id, person.name]),
            ]}
            onChange={(value) => setFilter('assignee', value)}
          />
          <FilterSelect
            label="Label"
            value={filters.label}
            options={labels.map((name) => [name, name])}
            onChange={(value) => setFilter('label', value)}
          />
          <FilterSelect
            label="Tenggat"
            value={filters.due}
            options={[
              ['overdue', 'Terlambat'],
              ['next_7_days', '7 hari ke depan'],
            ]}
            onChange={(value) => setFilter('due', value)}
          />
        </div>
      )}
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string | undefined;
  options: [value: string, label: string][];
  onChange: (value: string) => void;
}

function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  return (
    <NativeSelect
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => onChange(event.currentTarget.value)}
    >
      <NativeSelectOption value="">{label}: semua</NativeSelectOption>
      {options.map(([optionValue, optionLabel]) => (
        <NativeSelectOption key={optionValue} value={optionValue}>
          {optionLabel}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
