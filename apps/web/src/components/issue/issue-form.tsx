'use client';

import type { Issue } from '@orbit/contracts';
import { useState } from 'react';
import { FormError } from '@/components/form-message';
import { IssueFields, issueFormSchema } from '@/components/issue/issue-fields';
import { Button } from '@/components/ui/button';
import { useUpdateIssue } from '@/lib/issues';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';
import { useZodForm } from '@/lib/use-zod-form';

/**
 * Form menyimpan issue yang pertama kali ditampilkan (`base`). Jika orang lain
 * mengubahnya, tulisan pengguna tidak ditimpa dan ia diberi tahu.
 */
export function IssueForm({ issue }: { issue: Issue }) {
  const [base, setBase] = useState(issue);
  const [isDirty, setIsDirty] = useState(false);
  const update = useUpdateIssue(issue);
  useUnsavedWarning(isDirty);

  const isOutdated = getContent(base) !== getContent(issue);
  if (isOutdated && !isDirty) {
    setBase(issue);
  }

  const { errors, formProps } = useZodForm(issueFormSchema, (values) =>
    update.mutate(
      // Memindahkan kartu juga menaikkan versi, tetapi tidak mengubah isi form.
      { ...values, version: isOutdated ? base.version : issue.version },
      { onSuccess: () => setIsDirty(false) },
    ),
  );

  return (
    <form
      {...formProps}
      className="space-y-5"
      onChange={() => {
        setIsDirty(true);
        update.reset();
      }}
    >
      <IssueFields key={getContent(base)} issue={base} errors={errors} />
      {isOutdated && isDirty ? (
        <div role="alert" className="space-y-3 rounded-lg border p-4 text-sm">
          <p>
            Issue ini sudah diubah orang lain. Salin tulisan Anda jika masih diperlukan, lalu muat
            versi terbaru.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIsDirty(false);
              update.reset();
            }}
          >
            Muat versi terbaru
          </Button>
        </div>
      ) : (
        <FormError error={update.error} />
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" disabled={!isDirty || isOutdated || update.isPending}>
          {update.isPending ? 'Menyimpan…' : 'Simpan issue'}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {getSaveStatus(isDirty, update.isSuccess)}
        </p>
      </div>
    </form>
  );
}

function getSaveStatus(isDirty: boolean, isSaved: boolean): string {
  if (isDirty) {
    return 'Belum disimpan';
  }
  return isSaved ? 'Tersimpan' : '';
}

/** Bagian issue yang bisa diubah lewat form, untuk mengenali perubahan. */
function getContent(issue: Issue): string {
  return JSON.stringify([
    issue.type,
    issue.title,
    issue.description,
    issue.priority,
    issue.assignee?.id,
    issue.dueDate,
    issue.labels,
    issue.reproSteps,
    issue.actualResult,
    issue.expectedResult,
    issue.acceptanceCriteria,
  ]);
}
