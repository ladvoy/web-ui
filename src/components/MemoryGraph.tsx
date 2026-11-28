"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ForceGraphMethods, NodeObject } from "react-force-graph-2d";
import type { GraphEdge, GraphNode } from "@/lib/portrait";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false });

const FILL: Record<GraphNode["kind"], string> = {
  card: "#104f91",
  fact: "#238ce0",
  group: "#08a79b",
  person: "transparent",
};

const RADIUS: Record<GraphNode["kind"], number> = {
  card: 18,
  fact: 8,
  group: 13,
  person: 11,
};

const KIND: Record<GraphNode["kind"], string> = {
  card: "Карточка",
  fact: "Факт",
  group: "Группа",
  person: "Человек",
};

type GraphLink = { kind: GraphEdge["kind"] };

function endId(end: unknown): string {
  if (end && typeof end === "object" && "id" in end) return String((end as { id?: unknown }).id ?? "");
  return String(end ?? "");
}

export function MemoryGraph({ nodes, edges }: { nodes: GraphNode[]; edges: GraphEdge[] }) {
  const box = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
  const fitted = useRef(false);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const graphData = useMemo(
    () => ({
      nodes: nodes.map((node) => ({ ...node })),
      links: edges.map((edge) => ({ source: edge.from, target: edge.to, kind: edge.kind })),
    }),
    [nodes, edges],
  );

  const anchor = selected ?? hover;
  const linked = useMemo(() => {
    const ids = new Set<string>();
    if (!anchor) return ids;
    ids.add(anchor);
    for (const edge of edges) {
      if (edge.from === anchor) ids.add(edge.to);
      if (edge.to === anchor) ids.add(edge.from);
    }
    return ids;
  }, [anchor, edges]);

  useEffect(() => {
    fitted.current = false;
  }, [nodes, edges]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const apply = () => {
      const next = el.clientWidth;
      setWidth((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };
    apply();
    const watcher = new ResizeObserver(apply);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  const current = nodes.find((node) => node.id === selected) ?? null;
  const manyFacts = nodes.filter((node) => node.kind === "fact").length > 14;

  function focus(node: NodeObject<GraphNode>) {
    const id = node.id == null ? null : String(node.id);
    setSelected(id);
    const fg = fgRef.current;
    if (!fg || node.x == null || node.y == null) return;
    fg.centerAt(node.x, node.y, 700);
    fg.zoom(4, 700);
  }

  if (nodes.length === 0) {
    return <p className="muted">В памяти ещё нет карточек, которые вам видны.</p>;
  }

  return (
    <div className="graph-layout">
      <div className="graph-canvas" ref={box}>
        {width > 0 ? (
          <ForceGraph2D
            ref={fgRef as never}
            width={width}
            height={560}
            graphData={graphData}
            backgroundColor="#0a2240"
            cooldownTicks={120}
            warmupTicks={40}
            minZoom={0.4}
            maxZoom={8}
            nodeRelSize={4}
            nodeCanvasObjectMode={() => "replace"}
            nodeCanvasObject={(raw, ctx, globalScale) => {
              const node = raw as NodeObject<GraphNode>;
              if (node.x == null || node.y == null) return;
              const kind = node.kind;
              const hot = !anchor || linked.has(String(node.id));
              const r = RADIUS[kind] / globalScale;
              ctx.globalAlpha = hot ? 1 : 0.16;
              ctx.beginPath();
              ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
              if (kind === "person") {
                ctx.strokeStyle = "#e8edf3";
                ctx.lineWidth = 1.5 / globalScale;
                ctx.stroke();
              } else {
                ctx.fillStyle = FILL[kind];
                ctx.fill();
              }
              if (node.id === selected) {
                ctx.beginPath();
                ctx.arc(node.x, node.y, r + 5 / globalScale, 0, Math.PI * 2);
                ctx.strokeStyle = "#e8edf3";
                ctx.lineWidth = 1.5 / globalScale;
                ctx.stroke();
              }
              const showLabel = kind !== "fact" || !manyFacts || linked.has(String(node.id));
              if (showLabel) {
                const fontSize = (kind === "fact" ? 11 : 13) / globalScale;
                ctx.font = `${fontSize}px Manrope, sans-serif`;
                ctx.fillStyle = "#e8edf3";
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillText(node.label, node.x, node.y + r + 3 / globalScale);
              }
              ctx.globalAlpha = 1;
            }}
            nodePointerAreaPaint={(raw, color, ctx, globalScale) => {
              const node = raw as NodeObject<GraphNode>;
              if (node.x == null || node.y == null) return;
              const scale = typeof globalScale === "number" && globalScale > 0 ? globalScale : 1;
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(node.x, node.y, (RADIUS[node.kind] + 14) / scale, 0, Math.PI * 2);
              ctx.fill();
            }}
            linkColor={(link) => {
              if (!anchor) return "#1e3a5f";
              const from = endId(link.source);
              const to = endId(link.target);
              return from === anchor || to === anchor ? "#8fa3bd" : "rgba(30, 58, 95, 0.35)";
            }}
            linkWidth={(link) => (link.kind === "own" ? 1.6 : 1)}
            onNodeHover={(node) => setHover(node?.id == null ? null : String(node.id))}
            onNodeClick={(node) => focus(node as NodeObject<GraphNode>)}
            onBackgroundClick={() => {
              setSelected(null);
              fgRef.current?.zoomToFit(500, 48);
            }}
            onEngineStop={() => {
              if (fitted.current) return;
              fitted.current = true;
              fgRef.current?.zoomToFit(400, 48);
            }}
          />
        ) : null}
      </div>
      <aside className="graph-card" aria-live="polite">
        {current ? (
          <>
            <p className="kicker">{KIND[current.kind]}</p>
            <h2>{current.title}</h2>
            {current.lines.length ? (
              <dl className="spec">
                {current.lines.map((line) => (
                  <div key={line.key}>
                    <dt>{line.label}</dt>
                    <dd>{line.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="muted">
                {current.kind === "group" ? "В этой группе пока нет фактов." : "Заполненных полей нет."}
              </p>
            )}
            {current.href ? (
              <Link href={current.href}>
                {current.href.startsWith("/admin/cards/") ? "Открыть карточку" : "К родным"}
              </Link>
            ) : null}
          </>
        ) : (
          <p className="muted">Выберите узел. Карточка покажет то, что в памяти уже заполнено, и приблизит его.</p>
        )}
      </aside>
    </div>
  );
}
