import { BaseService } from './baseService';
import type { Tables, Insertable, Updatable } from '@/integrations/supabase/database.types';

class SstProgramaService extends BaseService<
  Tables<'sst_programas'>,
  Insertable<'sst_programas'>,
  Updatable<'sst_programas'>
> {
  constructor() {
    super('sst_programas', {
      searchColumn: 'titulo',
      defaultOrderBy: 'data_validade',
    });
  }
}

export const sstProgramaService = new SstProgramaService();
