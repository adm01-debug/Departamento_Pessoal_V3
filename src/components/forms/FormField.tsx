import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { forwardRef, useId } from 'react';

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  description?: string;
}

export const FormField = forwardRef<HTMLInputElement, FormFieldProps>(
  ({ label, error, description, className, id, 'aria-describedby': ariaDescribedBy, ...props }, ref) => {
    // QA 251 (UI-22): com `id={undefined}` e sem `name`, o rótulo apontava para
    // `htmlFor="undefined"` e não focava nada.
    const reactId = useId();
    const inputId = id || props.name || 'form-field-' + reactId;
    // Form labels / Error announcements: sem estes dois ids o leitor de tela lê
    // o campo sem saber que ele está inválido e sem ouvir o motivo. `role="alert"`
    // anuncia o erro no momento em que ele aparece (após o submit).
    const descricaoId = inputId + '-descricao';
    const erroId = inputId + '-erro';
    const ids = [ariaDescribedBy, description && !error ? descricaoId : null, error ? erroId : null]
      .filter(Boolean)
      .join(' ');
    return (
      <div className="space-y-2">
        {label && (
          <Label htmlFor={inputId} className={cn(error && 'text-destructive')}>
            {label}
          </Label>
        )}
        <Input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids || undefined}
          className={cn(error && 'border-destructive', className)}
          {...props}
        />
        {description && !error && (
          <p id={descricaoId} className="text-sm text-muted-foreground">
            {description}
          </p>
        )}
        {error && (
          <p id={erroId} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }
);

FormField.displayName = 'FormField';
