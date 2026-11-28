"use client";

import { useMemo, useState } from "react";
import type { GraphEdge, GraphNode } from "@/lib/portrait";

const W = 1000;
const H = 600;

const FILL: Record<GraphNode["kind"], string> = {
  card: "#104f91",
  fact: "#238ce0",
  group: "#08a79b",
  person: "transparent",
};

const RADIUS: Record<GraphNode["kind"], number> = {
  card: 16,
  fact: 6,
  group: 11,
  person: 9,
};

function layout(nodes: GraphNode[], edges: GraphEdge[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  const cx = W / 2;
  const cy = H / 2;
  const rings: Record<GraphNode["kind"], number> = { group: 150, card: 230, person: 340, fact: 300 };
  const phase: Record<GraphNode["kind"], number> = { group: 0.4, card: 2.2, person: 3.6, fact: 5.2 };
  const buckets: Record<GraphNode["kind"], GraphNode[]> = { group: [], card: [], person: [], fact: [] };
  for (const node of nodes) buckets[node.kind].push(node);
  (Object.keys(buckets) as GraphNode["kind"][]).forEach((kind) => {
    const list = buckets[kind];
    list.forEach((node, i) => {
      const turn = phase[kind] + (i / Math.max(list.length, 1)) * Math.PI * 2;
      pos.set(node.id, {
        x: cx + Math.cos(turn) * rings[kind],
        y: cy + Math.sin(turn) * rings[kind] * 0.72,
      });
    });
  });
  const parent = new Map(edges.filter((e) => e.kind === "fact").map((e) => [e.to, e.from]));
  for (const node of buckets.fact) {
    const from = pos.get(parent.get(node.id) ?? "");
    const at = pos.get(node.id);
    if (!from || !at) continue;
    at.x = from.x * 0.62 + at.x * 0.38;
    at.y = from.y * 0.62 + at.y * 0.38;
  }

  for (let step = 0; step < 40; step += 1) {
    const disp = new Map(nodes.map((n) => [n.id, { x: 0, y: 0 }]));
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = pos.get(nodes[i]!.id)!;
        const b = pos.get(nodes[j]!.id)!;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        const dist = Math.hypot(dx, dy) || 0.1;
        const push = 2800 / (dist * dist);
        dx = (dx / dist) * push;
        dy = (dy / dist) * push;
        const da = disp.get(nodes[i]!.id)!;
        const db = disp.get(nodes[j]!.id)!;
        da.x += dx;
        da.y += dy;
        db.x -= dx;
        db.y -= dy;
      }
    }
    for (const edge of edges) {
      const a = pos.get(edge.from);
      const b = pos.get(edge.to);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.1;
      const ideal = edge.kind === "fact" ? 120 : edge.kind === "own" ? 150 : 170;
      const pull = (dist - ideal) * 0.015;
      const da = disp.get(edge.from);
      const db = disp.get(edge.to);
      if (!da || !db) continue;
      da.x += (dx / dist) * pull;
      da.y += (dy / dist) * pull;
      db.x -= (dx / dist) * pull;
      db.y -= (dy / dist) * pull;
    }
    for (const node of nodes) {
      const at = pos.get(node.id)!;
      const d = disp.get(node.id)!;
      d.x += (cx - at.x) * 0.002;
      d.y += (cy - at.y) * 0.002;
      const mag = Math.hypot(d.x, d.y) || 1;
      const scale = mag > 14 ? 14 / mag : 1;
      at.x = Math.min(W - 28, Math.max(28, at.x + d.x * scale));
      at.y = Math.min(H - 28, Math.max(28, at.y + d.y * scale));
    }
  }
  return pos;
}

export function MemoryGraph({ nodes, edges }: { nodes: GraphNode[]; edges: GraphEdge[] }) {
  const pos = useMemo(() => layout(nodes, edges), [nodes, edges]);
  const [hover, setHover] = useState<string | null>(null);
  const linked = useMemo(() => {
    const ids = new Set<string>();
    if (!hover) return ids;
    ids.add(hover);
    for (const edge of edges) {
      if (edge.from === hover) ids.add(edge.to);
      if (edge.to === hover) ids.add(edge.from);
    }
    return ids;
  }, [edges, hover]);
  const manyFacts = nodes.filter((n) => n.kind === "fact").length > 14;

  if (nodes.length === 0) {
    return <p className="muted">В памяти ещё нет карточек, которые вам видны.</p>;
  }

  return (
    <div className="graph-canvas">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Граф памяти">
        {edges.map((edge) => {
          const a = pos.get(edge.from);
          const b = pos.get(edge.to);
          if (!a || !b) return null;
          const hot = !hover || linked.has(edge.from) || linked.has(edge.to);
          return (
            <line
              key={`${edge.kind}-${edge.from}-${edge.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={hot && hover ? "#8fa3bd" : "#1e3a5f"}
              strokeWidth={edge.kind === "own" ? 1.5 : 1}
              opacity={hot ? 1 : 0.15}
            />
          );
        })}
        {nodes.map((node) => {
          const at = pos.get(node.id);
          if (!at) return null;
          const hot = !hover || linked.has(node.id);
          const showLabel = node.kind !== "fact" || !manyFacts || linked.has(node.id);
          const body = (
            <>
              <circle
                cx={at.x}
                cy={at.y}
                r={RADIUS[node.kind]}
                fill={FILL[node.kind]}
                stroke={node.kind === "person" ? "#e8edf3" : FILL[node.kind]}
                strokeWidth={node.kind === "person" ? 1.5 : 0}
              />
              {showLabel ? (
                <text
                  x={at.x}
                  y={at.y + RADIUS[node.kind] + 12}
                  textAnchor="middle"
                  fill="#e8edf3"
                  fontSize={node.kind === "fact" ? 10 : 12}
                  fontFamily="Manrope, sans-serif"
                >
                  {node.label}
                </text>
              ) : null}
            </>
          );
          return (
            <g
              key={node.id}
              opacity={hot ? 1 : 0.18}
              onMouseEnter={() => setHover(node.id)}
              onMouseLeave={() => setHover(null)}
            >
              {node.href ? <a href={node.href}>{body}</a> : body}
              <title>{node.label}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
