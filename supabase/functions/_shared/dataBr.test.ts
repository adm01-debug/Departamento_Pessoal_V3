import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { dataBr } from './dataBr.ts';

Deno.test('dataBr: coluna DATE sai no mesmo dia', () => {
  assertEquals(dataBr('2027-01-04'), '04/01/2027');
  assertEquals(dataBr('2027-01-01'), '01/01/2027');
});

Deno.test('dataBr: timestamp sai no dia de São Paulo', () => {
  assertEquals(dataBr('2027-01-04T02:30:00+00:00'), '03/01/2027');
  assertEquals(dataBr('2027-01-04T12:00:00+00:00'), '04/01/2027');
});
