import { create } from 'zustand';
import { persist, subscribeWithSelector } from 'zustand/middleware';

/* ─── Types ─────────────────────────────────────────────────── */

export type WorkspaceContext = 'stochastic' | 'linear-algebra' | 'nonlinear';

export interface Vec3 { x: number; y: number; z: number }

export type NodeKind = 'code' | 'param' | 'viz' | 'matrix';

export interface SpatialNodeData {
  id: string;
  kind: NodeKind;
  pos: Vec3;
  width: number;
  height: number;
  label: string;
  /** Workspace it belongs to */
  workspace: WorkspaceContext;
  /** Model-specific payload */
  payload: Record<string, any>;
  /** Whether the node is currently selected */
  selected: boolean;
}

export interface Connection {
  id: string;
  from: string;
  to: string;
  /** Whether flow particles are animating */
  active: boolean;
}

export type CompileStatus = 'idle' | 'compiling' | 'done' | 'error';

export interface CompileState {
  status: CompileStatus;
  latencyMs: number;
  lastCompiled: number; // timestamp
}

export interface ModuleResource {
  id: string;
  name: string;
  memoryMb: number;
  cpuMs: number;
  category: string;
}

/* ─── Store Interface ───────────────────────────────────────── */

interface AgIdeState {
  // Workspace
  activeWorkspace: WorkspaceContext;
  setActiveWorkspace: (ws: WorkspaceContext) => void;

  // Nodes
  nodes: Record<string, SpatialNodeData>;
  addNode: (node: SpatialNodeData) => void;
  removeNode: (id: string) => void;
  moveNode: (id: string, pos: Partial<Vec3>) => void;
  resizeNode: (id: string, w: number, h: number) => void;
  selectNode: (id: string | null) => void;
  updateNodePayload: (id: string, payload: Record<string, any>) => void;
  clearAllNodes: () => void;

  // Connections
  connections: Connection[];
  addConnection: (from: string, to: string) => void;
  removeConnection: (id: string) => void;
  activateConnection: (id: string) => void;
  deactivateConnection: (id: string) => void;

  // Viewport
  viewportOffset: { x: number; y: number };
  zoom: number;
  setViewport: (offset: { x: number; y: number }) => void;
  setZoom: (zoom: number) => void;

  // Compile
  compileStates: Record<string, CompileState>;
  triggerCompile: (nodeId: string) => void;
  finishCompile: (nodeId: string, latencyMs: number, status: CompileStatus) => void;

  // Memory topography
  showMemoryTopography: boolean;
  toggleMemoryTopography: () => void;
  moduleResources: ModuleResource[];
  setModuleResources: (resources: ModuleResource[]) => void;

  // Param scrub
  scrubbing: { nodeId: string; paramKey: string; vizNodeId: string } | null;
  startScrub: (nodeId: string, paramKey: string, vizNodeId: string) => void;
  endScrub: () => void;
}

/* ─── Helpers ───────────────────────────────────────────────── */

let connIdCounter = 0;
const nextConnId = () => `conn-${++connIdCounter}`;

/* ─── Store ─────────────────────────────────────────────────── */

export const useAgIdeStore = create<AgIdeState>()(
  persist(
    subscribeWithSelector((set) => ({
      // Workspace
      activeWorkspace: 'stochastic',
      setActiveWorkspace: (ws) => set({ activeWorkspace: ws }),

      // Nodes
      nodes: {},
      addNode: (node) =>
        set((s) => ({ nodes: { ...s.nodes, [node.id]: node } })),
      removeNode: (id) =>
        set((s) => {
          const next = { ...s.nodes };
          delete next[id];
          return {
            nodes: next,
            connections: s.connections.filter((c) => c.from !== id && c.to !== id),
          };
        }),
      moveNode: (id, pos) =>
        set((s) => {
          const node = s.nodes[id];
          if (!node) return s;
          return {
            nodes: {
              ...s.nodes,
              [id]: { ...node, pos: { ...node.pos, ...pos } },
            },
          };
        }),
      resizeNode: (id, w, h) =>
        set((s) => {
          const node = s.nodes[id];
          if (!node) return s;
          return {
            nodes: { ...s.nodes, [id]: { ...node, width: w, height: h } },
          };
        }),
      selectNode: (id) =>
        set((s) => {
          const next: Record<string, SpatialNodeData> = {};
          for (const [k, v] of Object.entries(s.nodes)) {
            next[k] = { ...v, selected: k === id };
          }
          return { nodes: next };
        }),
      updateNodePayload: (id, payload) =>
        set((s) => {
          const node = s.nodes[id];
          if (!node) return s;
          return {
            nodes: {
              ...s.nodes,
              [id]: { ...node, payload: { ...node.payload, ...payload } },
            },
          };
        }),
      clearAllNodes: () => set({ nodes: {}, connections: [] }),

      // Connections
      connections: [],
      addConnection: (from, to) =>
        set((s) => ({
          connections: [
            ...s.connections,
            { id: nextConnId(), from, to, active: false },
          ],
        })),
      removeConnection: (id) =>
        set((s) => ({
          connections: s.connections.filter((c) => c.id !== id),
        })),
      activateConnection: (id) =>
        set((s) => ({
          connections: s.connections.map((c) =>
            c.id === id ? { ...c, active: true } : c
          ),
        })),
      deactivateConnection: (id) =>
        set((s) => ({
          connections: s.connections.map((c) =>
            c.id === id ? { ...c, active: false } : c
          ),
        })),

      // Viewport
      viewportOffset: { x: 0, y: 0 },
      zoom: 1,
      setViewport: (offset) => set({ viewportOffset: offset }),
      setZoom: (zoom) => set({ zoom: Math.max(0.3, Math.min(2, zoom)) }),

      // Compile
      compileStates: {},
      triggerCompile: (nodeId) =>
        set((s) => ({
          compileStates: {
            ...s.compileStates,
            [nodeId]: { status: 'compiling', latencyMs: 0, lastCompiled: Date.now() },
          },
        })),
      finishCompile: (nodeId, latencyMs, status) =>
        set((s) => ({
          compileStates: {
            ...s.compileStates,
            [nodeId]: { status, latencyMs, lastCompiled: Date.now() },
          },
        })),

      // Memory topography
      showMemoryTopography: false,
      toggleMemoryTopography: () =>
        set((s) => ({ showMemoryTopography: !s.showMemoryTopography })),
      moduleResources: [],
      setModuleResources: (resources) => set({ moduleResources: resources }),

      // Param scrub
      scrubbing: null,
      startScrub: (nodeId, paramKey, vizNodeId) =>
        set({ scrubbing: { nodeId, paramKey, vizNodeId } }),
      endScrub: () => set({ scrubbing: null }),
    })),
    {
      name: 'ag-ide-state',
      partialize: (state) => ({
        activeWorkspace: state.activeWorkspace,
        nodes: state.nodes,
        connections: state.connections,
        viewportOffset: state.viewportOffset,
        zoom: state.zoom,
      }),
    }
  )
);

/* ─── Memoized Selectors ──────────────────────────────────── */
/* Use these instead of destructuring the whole store.
 * Each selector returns a stable reference when the selected
 * slice hasn't changed, preventing unnecessary re-renders.     */

export const useNodes = () => useAgIdeStore(s => s.nodes);
export const useConnections = () => useAgIdeStore(s => s.connections);
export const useActiveWorkspace = () => useAgIdeStore(s => s.activeWorkspace);
export const useZoom = () => useAgIdeStore(s => s.zoom);
export const useViewportOffset = () => useAgIdeStore(s => s.viewportOffset);
export const useCompileStates = () => useAgIdeStore(s => s.compileStates);
export const useScrubbing = () => useAgIdeStore(s => s.scrubbing);
export const useShowMemoryTopography = () => useAgIdeStore(s => s.showMemoryTopography);

/* ─── Action Selectors (stable references — actions never change) ── */
export const useNodeActions = () => useAgIdeStore(s => ({
  addNode: s.addNode,
  removeNode: s.removeNode,
  moveNode: s.moveNode,
  resizeNode: s.resizeNode,
  selectNode: s.selectNode,
  updateNodePayload: s.updateNodePayload,
  clearAllNodes: s.clearAllNodes,
}));

export const useConnectionActions = () => useAgIdeStore(s => ({
  addConnection: s.addConnection,
  removeConnection: s.removeConnection,
  activateConnection: s.activateConnection,
  deactivateConnection: s.deactivateConnection,
}));
