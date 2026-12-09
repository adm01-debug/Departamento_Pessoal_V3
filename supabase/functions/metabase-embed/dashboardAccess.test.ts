import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { isConfiguredDashboard } from "./dashboardAccess.ts";

Deno.test("isConfiguredDashboard aceita só os dashboards configurados", () => {
  // Os dois painéis que a DashboardPage realmente desenha.
  assertEquals(isConfiguredDashboard(1), true);
  assertEquals(isConfiguredDashboard(2), true);
  // Um id arbitrário do Metabase não vira token assinado.
  assertEquals(isConfiguredDashboard(5), false);
  assertEquals(isConfiguredDashboard(0), false);
  assertEquals(isConfiguredDashboard(Number.NaN), false);
});
