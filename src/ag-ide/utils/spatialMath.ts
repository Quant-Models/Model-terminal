import { Vec3, SpatialNodeData } from '../store/useAgIdeStore';

export const SNAP_DISTANCE = 20;

/**
 * Calculates the Euclidean distance between two points
 */
export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
}

/**
 * Checks if a bounding box overlaps with another
 */
export function isOverlapping(
  n1: { pos: Vec3; width: number; height: number },
  n2: { pos: Vec3; width: number; height: number }
): boolean {
  return (
    n1.pos.x < n2.pos.x + n2.width &&
    n1.pos.x + n1.width > n2.pos.x &&
    n1.pos.y < n2.pos.y + n2.height &&
    n1.pos.y + n1.height > n2.pos.y
  );
}

/**
 * Finds the nearest snap position for a given node against a list of other nodes
 */
export function calculateSnapPosition(
  activeNode: { pos: Vec3; width: number; height: number; id: string },
  nodes: SpatialNodeData[]
): { x: number; y: number } | null {
  for (const node of nodes) {
    if (node.id === activeNode.id) continue;
    
    const snapPoints = [
      // Right edge of node to Left edge of activeNode
      { x: node.pos.x + node.width, y: node.pos.y },
      // Bottom edge of node to Top edge of activeNode
      { x: node.pos.x, y: node.pos.y + node.height },
      // Left edge of node to Right edge of activeNode
      { x: node.pos.x - activeNode.width, y: node.pos.y },
      // Top edge of node to Bottom edge of activeNode
      { x: node.pos.x, y: node.pos.y - activeNode.height },
    ];

    for (const point of snapPoints) {
      if (distance({ x: activeNode.pos.x, y: activeNode.pos.y }, point) < SNAP_DISTANCE) {
        return point;
      }
    }
  }
  return null;
}

/**
 * Calculates the center points of two nodes for drawing connection lines
 */
export function getConnectionPoints(
  fromNode: { pos: Vec3; width: number; height: number },
  toNode: { pos: Vec3; width: number; height: number }
): { x1: number; y1: number; x2: number; y2: number } {
  const fromCenterX = fromNode.pos.x + fromNode.width / 2;
  const fromCenterY = fromNode.pos.y + fromNode.height / 2;
  const toCenterX = toNode.pos.x + toNode.width / 2;
  const toCenterY = toNode.pos.y + toNode.height / 2;

  // Simple bounding box intersection logic to find edge points could go here.
  // For now, returning centers is sufficient if SVG paths are drawn underneath.

  return {
    x1: fromCenterX,
    y1: fromCenterY,
    x2: toCenterX,
    y2: toCenterY,
  };
}

/**
 * Generates an SVG path data string (cubic bezier) between two points
 */
export function generateBezierPath(x1: number, y1: number, x2: number, y2: number): string {
  // Add some curvature based on the distance
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx1 = x1 + dx * 0.4;
  const cy1 = y1 + dy * 0.1;
  const cx2 = x2 - dx * 0.4;
  const cy2 = y2 - dy * 0.1;
  
  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}
