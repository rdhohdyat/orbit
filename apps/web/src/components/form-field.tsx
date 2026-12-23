import { useId } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
}

type WithField<Props> = Props & FieldProps & { name: string };

export function FormField({ label, hint, error, ...props }: WithField<ComponentProps<'input'>>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <Input className="h-10" {...control} {...props} />}
    </Field>
  );
}

export function FormTextarea({
  label,
  hint,
  error,
  ...props
}: WithField<ComponentProps<'textarea'>>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <Textarea {...control} {...props} />}
    </Field>
  );
}

export function FormSelect({
  label,
  hint,
  error,
  ...props
}: WithField<Omit<ComponentProps<'select'>, 'size'>>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => <NativeSelect className="w-full [&>select]:h-10" {...control} {...props} />}
    </Field>
  );
}

interface ControlProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

/** Menghubungkan label, petunjuk, dan pesan error dengan isian untuk pembaca layar. */
function Field({
  label,
  hint,
  error,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const message = error ?? hint;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p
          id={`${id}-message`}
          className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
        >
          {message}
        </p>
      )}
    </div>
  );
}
