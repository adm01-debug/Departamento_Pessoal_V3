/**
 * Tipos compartilhados do designer de workflow.
 *
 * Item outros-0451: `WfNode`/`WfConnection` viviam em `WorkflowDesigner.tsx`,
 * então `NodeInspector` e `ordenarEtapas` importavam o componente só pelos
 * tipos — e o Designer importava o Inspector: ciclo entre arquivo grande e
 * pequeno, que quebrava o tree-shaking e o hot reload. Aqui não há runtime.
 */
export interface WfNode {
  id: string;
  type: WfNodeType;
  x: number;
  y: number;
  label: string;
  config: Record<string, unknown>;
}

export type WfNodeType = 'start' | 'end' | 'aprovador' | 'gateway_xor' | 'gateway_and' | 'email' | 'delay' | 'webhook';

export interface WfConnection {
  id: string;
  from: string;
  to: string;
  label?: string;
}
