'use client';

import {
  createIssueSchema,
  issueLabelsSchema,
  issuePrioritySchema,
  issueTypeSchema,
} from '@orbit/contracts';
import type { Issue } from '@orbit/contracts';
import { useState } from 'react';
import { z } from 'zod';
import { FormField, FormSelect, FormTextarea } from '@/components/form-field';
import { NativeSelectOption } from '@/components/ui/native-select';
import { useAssignees, useLabels } from '@/lib/issues';
import { ISSUE_PRIORITY_LABELS, ISSUE_TYPE_LABELS } from '@/lib/labels';

/** Isian form selalu berupa teks, jadi label dan penanggung jawab diubah dulu. */
export const issueFormSchema = createIssueSchema.omit({ status: true }).extend({
  labels: z
    .string()
    .transform((text) => text.split(',').filter((name) => name.trim() !== ''))
    .pipe(issueLabelsSchema),
  assigneeId: z
    .string()
    .transform((id) => id || null)
    .pipe(z.uuid().nullable()),
});

interface IssueFieldsProps {
  /** Kosong saat membuat issue baru. */
  issue?: Issue;
  errors: Record<string, string>;
}

export function IssueFields({ issue, errors }: IssueFieldsProps) {
  const [type, setType] = useState(issue?.type ?? 'task');
  const { data: assignees = issue?.assignee ? [issue.assignee] : [] } = useAssignees();
  const { data: labels = [] } = useLabels();
  const isBug = type === 'bug';

  return (
    <>
      <FormField
        label="Judul"
        name="title"
        autoComplete="off"
        defaultValue={issue?.title}
        error={errors.title}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormSelect
          label="Jenis"
          name="type"
          value={type}
          onChange={(event) => setType(issueTypeSchema.parse(event.currentTarget.value))}
          error={errors.type}
        >
          {issueTypeSchema.options.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {ISSUE_TYPE_LABELS[option]}
            </NativeSelectOption>
          ))}
        </FormSelect>
        <FormSelect
          label="Prioritas"
          name="priority"
          defaultValue={issue?.priority ?? 'medium'}
          error={errors.priority}
        >
          {issuePrioritySchema.options.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {ISSUE_PRIORITY_LABELS[option]}
            </NativeSelectOption>
          ))}
        </FormSelect>
        <FormSelect
          // Pilihannya datang belakangan, jadi nilai awal dipasang ulang saat siap.
          key={assignees.length}
          label="Penanggung jawab"
          name="assigneeId"
          defaultValue={issue?.assignee?.id ?? ''}
          error={errors.assigneeId}
        >
          <NativeSelectOption value="">Belum ditugaskan</NativeSelectOption>
          {assignees.map((person) => (
            <NativeSelectOption key={person.id} value={person.id}>
              {person.name}
            </NativeSelectOption>
          ))}
        </FormSelect>
        <FormField
          label="Tenggat"
          name="dueDate"
          type="date"
          defaultValue={issue?.dueDate ?? ''}
          error={errors.dueDate}
        />
      </div>
      <FormField
        label="Label"
        name="labels"
        autoComplete="off"
        defaultValue={issue?.labels.join(', ')}
        hint={
          labels.length > 0
            ? `Pisahkan dengan koma. Sudah ada: ${labels.join(', ')}.`
            : 'Pisahkan dengan koma.'
        }
        error={errors.labels}
      />
      <FormTextarea
        label="Deskripsi"
        name="description"
        rows={4}
        defaultValue={issue?.description}
        error={errors.description}
      />
      {/* Isian yang tersembunyi tetap terkirim, jadi tidak hilang saat jenis diganti. */}
      <div hidden={!isBug} className="space-y-5">
        <FormTextarea
          label="Langkah reproduksi"
          name="reproSteps"
          rows={3}
          defaultValue={issue?.reproSteps}
          error={errors.reproSteps}
        />
        <FormTextarea
          label="Hasil aktual"
          name="actualResult"
          rows={2}
          defaultValue={issue?.actualResult}
          error={errors.actualResult}
        />
        <FormTextarea
          label="Hasil yang diharapkan"
          name="expectedResult"
          rows={2}
          defaultValue={issue?.expectedResult}
          error={errors.expectedResult}
        />
      </div>
      <div hidden={isBug}>
        <FormTextarea
          label="Kriteria selesai"
          name="acceptanceCriteria"
          rows={3}
          defaultValue={issue?.acceptanceCriteria}
          error={errors.acceptanceCriteria}
        />
      </div>
    </>
  );
}
