import { BaseService } from './baseService';
import type { Tables, Insertable, Updatable } from '@/integrations/supabase/database.types';

class SstRiscoService extends BaseService<
  Tables<'sst_riscos_ambientais'>,
  Insertable<'sst_riscos_ambientais'>,
  Updatable<'sst_riscos_ambientais'>
> {
  constructor() {
    super('sst_riscos_ambientais', {
      searchColumn: 'agente',
      defaultOrderBy: 'agente',
    });
  }
}

export const sstRiscoService = new SstRiscoService();
