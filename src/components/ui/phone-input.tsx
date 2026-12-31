// V15-189: src/components/ui/phone-input.tsx
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { maskPhone } from '@/lib/masks';
import { Input } from './input';

interface PhoneInputProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /**
   * Sem `id` o `<label htmlFor>` de quem usa este campo não associa nada, e
   * duas caixas de telefone na mesma tela ficam indistinguíveis — para leitor
   * de tela e para teste.
   */
  id?: string;
  'aria-label'?: string;
}

export function PhoneInput({
  value: controlledValue,
  onChange,
  placeholder = '(00) 00000-0000',
  className,
  disabled,
  id,
  'aria-label': ariaLabel,
}: PhoneInputProps) {
  const [displayValue, setDisplayValue] = useState(controlledValue ? maskPhone(controlledValue) : '');
  const [lastControlled, setLastControlled] = useState(controlledValue);

  // Sincroniza com a prop controlada durante o render (sem useEffect/setState-in-effect).
  if (controlledValue !== lastControlled) {
    setLastControlled(controlledValue);
    if (controlledValue) setDisplayValue(maskPhone(controlledValue));
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = maskPhone(e.target.value);
    setDisplayValue(formatted);
    onChange?.(e.target.value.replace(/\D/g, ''));
  };

  return (
    <Input
      id={id}
      aria-label={ariaLabel}
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      className={cn(className)}
      disabled={disabled}
    />
  );
}
