// V15-199: src/components/forms/FormSelect.tsx
import { useId } from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

interface FormSelectProps {
  label?: string;
  error?: string;
  description?: string;
  placeholder?: string;
  options: Option[];
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

export function FormSelect({
  label,
  error,
  description,
  placeholder = 'Selecione...',
  options,
  value,
  onChange,
  disabled,
  className,
}: FormSelectProps) {
  // QA 251 (UI-22): o rótulo não estava ligado ao gatilho do Select.
  const reactId = useId();
  const triggerId = `form-select-${reactId}`;
  const errorId = `${triggerId}-erro`;
  return (
    <div className="space-y-2">
      {label && (
        <Label htmlFor={triggerId} className={cn(error && 'text-destructive')}>
          {label}
        </Label>
      )}
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          id={triggerId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(error && 'border-destructive', className)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {description && !error && <p className="text-sm text-muted-foreground">{description}</p>}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
