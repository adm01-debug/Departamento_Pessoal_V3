import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { secureJsonParse } from '@/utils/secureJson';
import { loggerService } from '@/services/loggerService';

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? secureJsonParse<T>(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  // Item outros-0434: a versao anterior calculava `value(storedValue)` a partir
  // do closure e declarava `storedValue` nas deps. Dois setters no mesmo tick
  // (ou um setter guardado em callback antigo) partiam do valor velho e a
  // segunda chamada sobrescrevia a primeira. O setter funcional do React
  // resolve com o estado real, e por isso o callback nao depende de mais nada
  // alem da key.
  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      setStoredValue((anterior) => {
        try {
          const valueToStore = value instanceof Function ? (value as (val: T) => T)(anterior) : value;
          const serializado = JSON.stringify(valueToStore);
          window.localStorage.setItem(key, serializado);
          window.dispatchEvent(new StorageEvent('storage', { key, newValue: serializado }));
          return valueToStore;
        } catch (error) {
          loggerService.error('useLocalStorage error', { key }, error instanceof Error ? error : undefined);
          toast.error('Erro ao salvar dados localmente. Verifique o armazenamento do navegador.');
          return anterior;
        }
      });
    },
    [key]
  );

  const removeValue = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
      setStoredValue(initialValue);
    } catch (error) {
      loggerService.error('useLocalStorage remove error', { key }, error instanceof Error ? error : undefined);
      toast.error('Erro ao remover dados locais.');
    }
  }, [key, initialValue]);

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === key && e.newValue) {
        try {
          setStoredValue(secureJsonParse<T>(e.newValue));
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [key]);

  return [storedValue, setValue, removeValue] as const;
}
