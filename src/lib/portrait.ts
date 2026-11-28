import type { Card, Disclosure, Fact, InterpretationRule, Source, TimeRange, Visibility } from "./brain-client";

export type Slot = { key: string; label: string; value: string };

export type GraphNode = {
  id: string;
  kind: "card" | "fact" | "group" | "person";
  label: string;
  title: string;
  lines: Slot[];
  href?: string;
};

export type GraphEdge = {
  from: string;
  to: string;
  kind: "fact" | "group" | "own";
};

export const CARD_TYPES = ["person", "pet", "place", "organization", "object", "project", "topic"] as const;
export const SOURCE_TYPES = ["document", "message", "note", "observation", "interview", "conversation"] as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DURATION = /^P(\d+Y)?(\d+M)?(\d+W)?(\d+D)?$/;
const NAME = /^[\p{L}\p{N}_-]{1,40}$/u;

export type FactWrite = {
  text: string;
  source?: Source;
  fields: Record<string, unknown>;
  groupNames: string[];
};

export type CardWrite = {
  name: string;
  type: string;
  aliases: string[];
  defaults: NonNullable<Card["defaults"]>;
  groupNames: string[];
};

function read(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

export function splitList(raw: string): string[] {
  return raw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function validDate(s: string): boolean {
  if (!DATE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m ?? 1) - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === (m ?? 1) - 1 && dt.getUTCDate() === d;
}

export function validGroupName(name: string): boolean {
  return NAME.test(name);
}

export function portraitError(error: string): string {
  if (error === "Unknown role") return "Такой роли в группе нет. Роли задаются у родных.";
  if (error === "Unknown principal") return "Такого человека в группе нет.";
  if (error === "Not visible") return "Эту запись вам нельзя править.";
  return "Мозг не принял запись.";
}

function visText(v?: Visibility | null): string {
  if (!v?.mode) return "";
  if (v.mode === "everyone") return "все";
  if (v.mode === "owner") return "только владелец";
  if (v.mode === "role") return v.role ? `роль ${v.role}` : "";
  if (v.mode === "list") return v.principals?.length ? v.principals.join(", ") : "";
  return "";
}

function shownVis(v?: Visibility | null): string {
  return visText(v) || "только владелец";
}

function listText(xs?: string[]): string {
  return xs?.length ? xs.join(", ") : "";
}

function timeText(t?: TimeRange | null): string {
  if (!t?.from && !t?.to) return "";
  if (t.from && t.to) return `${t.from} — ${t.to}`;
  if (t.from) return `с ${t.from}`;
  return `до ${t.to}`;
}

function ruleText(rules?: InterpretationRule[]): string {
  if (!rules?.length) return "";
  return rules
    .map((r) => {
      const when = Object.entries(r.when ?? {})
        .map(([k, v]) => `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`)
        .join(", ");
      const body = r.text || r.directive || "";
      return [when, body].filter(Boolean).join(": ");
    })
    .join(" · ");
}

function discText(d?: Disclosure | null): string {
  if (!d?.until) return "";
  const then = visText(d.then);
  return [`до ${d.until}`, then ? `потом ${then}` : "", d.meanwhile ?? ""].filter(Boolean).join("; ");
}

function sourceText(s?: Source): string {
  if (!s?.ref) return "";
  return [s.type, s.ref, s.date, s.note].filter(Boolean).join(" · ");
}

export function cardSlots(card: Card): Slot[] {
  const d = card.defaults ?? {};
  return [
    { key: "aliases", label: "Псевдонимы", value: listText(card.aliases) },
    { key: "visibility", label: "Видимость", value: shownVis(d.visibility) },
    { key: "keys", label: "Ключи", value: listText(d.keys) },
    { key: "time", label: "Время", value: timeText(d.time) },
    { key: "revalidate", label: "Перепроверка", value: d.revalidate ?? "" },
    { key: "core", label: "Ядро", value: listText(d.core) },
    { key: "interpretation", label: "Интерпретация", value: ruleText(d.interpretation) },
    { key: "disclosure", label: "Раскрытие", value: discText(d.disclosure) },
  ];
}

export function factSlots(fact: Fact): Slot[] {
  return [
    { key: "source", label: "Источник", value: sourceText(fact.source) },
    { key: "groups", label: "Группы", value: listText(fact.groups) },
    { key: "visibility", label: "Видимость", value: shownVis(fact.visibility) },
    { key: "keys", label: "Ключи", value: listText(fact.keys) },
    { key: "time", label: "Время", value: timeText(fact.time) },
    { key: "revalidate", label: "Перепроверка", value: fact.revalidate ?? "" },
    { key: "core", label: "Ядро", value: listText(fact.core) },
    { key: "interpretation", label: "Интерпретация", value: ruleText(fact.interpretation) },
    { key: "disclosure", label: "Раскрытие", value: discText(fact.disclosure) },
  ];
}

/** Slots the screen should call out as empty. Unset visibility is owner-only, not a hole. */
export function missLabels(slots: Slot[]): string[] {
  return slots.filter((s) => !s.value && s.key !== "visibility").map((s) => s.label.toLowerCase());
}

function filled(slots: Slot[]): Slot[] {
  return slots.filter((s) => s.value);
}

function statusLabel(status: string): string {
  if (status === "confirmed") return "знание";
  if (status === "pending") return "ждёт";
  if (status === "rejected") return "отклонено";
  return status;
}

export function simpleRule(rules?: InterpretationRule[]): { role: string; kind: "text" | "directive"; value: string } | null {
  const rule = rules?.[0];
  if (!rule || rules.length !== 1) return null;
  const role = rule.when?.role;
  if (typeof role !== "string" || !role) return null;
  const keys = Object.keys(rule.when ?? {});
  if (keys.length !== 1 || keys[0] !== "role") return null;
  if (rule.text && !rule.directive) return { role, kind: "text", value: rule.text };
  if (rule.directive && !rule.text) return { role, kind: "directive", value: rule.directive };
  return null;
}

type Ok<T> = { ok: true; value: T };
type Err = { ok: false; error: string };

function parseVisibility(mode: string, role: string, people: string): Ok<Visibility | undefined> | Err {
  if (!mode) return { ok: true, value: undefined };
  if (mode === "everyone" || mode === "owner") return { ok: true, value: { mode } };
  if (mode === "role") {
    if (!NAME.test(role)) return { ok: false, error: "Для видимости по роли нужно имя роли." };
    return { ok: true, value: { mode, role } };
  }
  if (mode === "list") {
    const principals = splitList(people);
    if (!principals.length || principals.some((p) => !NAME.test(p))) {
      return { ok: false, error: "Для списка видимости нужны slug людей через запятую." };
    }
    return { ok: true, value: { mode, principals } };
  }
  return { ok: false, error: "Неизвестная видимость." };
}

function parseNames(raw: string, label: string): Ok<string[]> | Err {
  const value = splitList(raw);
  if (value.some((n) => !NAME.test(n))) {
    return { ok: false, error: `${label}: буквы, цифры, дефис или подчёркивание, до 40 знаков.` };
  }
  return { ok: true, value };
}

function parseWords(raw: string, label: string): Ok<string[]> | Err {
  const value = splitList(raw);
  if (value.some((w) => w.length > 60)) return { ok: false, error: `${label} длиннее 60 знаков.` };
  return { ok: true, value };
}

function parseRevalidate(raw: string): Ok<string> | Err {
  if (!raw || raw === "never" || DURATION.test(raw)) return { ok: true, value: raw };
  return { ok: false, error: "Перепроверка: P1M, P6M, P1Y или never." };
}

function parseTime(fd: FormData): Ok<TimeRange | undefined> | Err {
  const from = read(fd, "timeFrom");
  const to = read(fd, "timeTo");
  if (from && !validDate(from)) return { ok: false, error: "Дата «с» в формате ГГГГ-ММ-ДД." };
  if (to && !validDate(to)) return { ok: false, error: "Дата «по» в формате ГГГГ-ММ-ДД." };
  if (from && to && from > to) return { ok: false, error: "Дата «по» раньше даты «с»." };
  if (!from && !to) return { ok: true, value: undefined };
  return { ok: true, value: { ...(from ? { from } : {}), ...(to ? { to } : {}) } };
}

function parseRule(fd: FormData): Ok<InterpretationRule | undefined> | Err {
  const role = read(fd, "interpRole");
  const kind = read(fd, "interpKind");
  const body = read(fd, "interpValue");
  if (!role && !body) return { ok: true, value: undefined };
  if (!role || !body || (kind !== "text" && kind !== "directive")) {
    return { ok: false, error: "Интерпретация: роль и текст либо указание." };
  }
  if (!NAME.test(role)) return { ok: false, error: "Роль в интерпретации записана неверно." };
  const rule: InterpretationRule = { when: { role } };
  if (kind === "directive") rule.directive = body;
  else rule.text = body;
  return { ok: true, value: rule };
}

function parseInterpretation(fd: FormData): Ok<InterpretationRule[]> | Err {
  if (fd.get("clearInterp") === "on") return { ok: true, value: [] };
  const one = parseRule(fd);
  if (!one.ok) return one;
  if (one.value) return { ok: true, value: [one.value] };
  const raw = read(fd, "interpJson");
  if (!raw) return { ok: true, value: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return { ok: true, value: [] };
    return { ok: true, value: parsed as InterpretationRule[] };
  } catch {
    return { ok: true, value: [] };
  }
}

function parseDisclosure(fd: FormData): Ok<Disclosure | undefined> | Err {
  if (fd.get("clearDisc") === "on") return { ok: true, value: undefined };
  const until = read(fd, "discUntil");
  const thenMode = read(fd, "discThen");
  const meanwhile = read(fd, "discMeanwhile");
  const review = read(fd, "discReview");
  if (!until && !thenMode && !meanwhile && !review) {
    const raw = read(fd, "discJson");
    if (!raw) return { ok: true, value: undefined };
    try {
      const parsed = JSON.parse(raw) as Disclosure;
      if (parsed && typeof parsed === "object" && parsed.until) return { ok: true, value: parsed };
    } catch {
      /* drop unreadable leftover */
    }
    return { ok: true, value: undefined };
  }
  if (!until || until.length > 80 || /[\n\r]/.test(until)) {
    return { ok: false, error: "Раскрытие: дата или короткое условие." };
  }
  const then = parseVisibility(thenMode, read(fd, "discThenRole"), read(fd, "discThenPeople"));
  if (!then.ok) return then;
  if (!then.value) return { ok: false, error: "Раскрытие: кому открыть потом." };
  const checked = parseRevalidate(review);
  if (!checked.ok) return { ok: false, error: "Пересмотр раскрытия: P1M или never." };
  const disclosure: Disclosure = { until, then: then.value };
  if (meanwhile) disclosure.meanwhile = meanwhile;
  if (checked.value) disclosure.review = checked.value;
  return { ok: true, value: disclosure };
}

function fail<T>(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export function parseCardForm(fd: FormData): { ok: true; data: CardWrite } | Err {
  const name = read(fd, "name");
  const type = read(fd, "type");
  if (!name) return fail("Нужно имя карточки.");
  if (!type || type.length > 40) return fail("Нужен тип карточки.");
  const aliases = splitList(read(fd, "aliases"));
  if (aliases.some((a) => a.length > 80)) return fail("Псевдоним длиннее 80 знаков.");
  const vis = parseVisibility(read(fd, "visMode"), read(fd, "visRole"), read(fd, "visPeople"));
  if (!vis.ok) return vis;
  const keys = parseWords(read(fd, "keys"), "Ключи");
  if (!keys.ok) return keys;
  const time = parseTime(fd);
  if (!time.ok) return time;
  const revalidate = parseRevalidate(read(fd, "revalidate"));
  if (!revalidate.ok) return revalidate;
  const core = parseNames(read(fd, "core"), "Ядро");
  if (!core.ok) return core;
  const interpretation = parseInterpretation(fd);
  if (!interpretation.ok) return interpretation;
  const disclosure = parseDisclosure(fd);
  if (!disclosure.ok) return disclosure;
  const defaults: NonNullable<Card["defaults"]> = {};
  if (vis.value) defaults.visibility = vis.value;
  if (keys.value.length) defaults.keys = keys.value;
  if (time.value) defaults.time = time.value;
  if (revalidate.value) defaults.revalidate = revalidate.value;
  if (core.value.length) defaults.core = core.value;
  if (interpretation.value.length) defaults.interpretation = interpretation.value;
  if (disclosure.value) defaults.disclosure = disclosure.value;
  return { ok: true, data: { name, type, aliases, defaults, groupNames: core.value } };
}

export function parseFactForm(fd: FormData, mode: "create" | "replace"): { ok: true; data: FactWrite } | Err {
  const text = read(fd, "text");
  if (!text) return fail("Нужен текст факта: одна мысль, понятная сама по себе.");
  if (text.length > 4000) return fail("Текст факта длиннее 4000 знаков.");
  const sourceType = read(fd, "sourceType");
  const sourceRef = read(fd, "sourceRef");
  const sourceDate = read(fd, "sourceDate");
  const sourceNote = read(fd, "sourceNote");
  let source: Source | undefined;
  if (sourceRef || sourceDate || sourceNote) {
    if (!sourceRef) return fail("У источника нужна ссылка.");
    if (!SOURCE_TYPES.includes(sourceType as (typeof SOURCE_TYPES)[number])) return fail("Неизвестный тип источника.");
    if (sourceDate && !validDate(sourceDate)) return fail("Дата источника в формате ГГГГ-ММ-ДД.");
    source = { type: sourceType, ref: sourceRef };
    if (sourceDate) source.date = sourceDate;
    if (sourceNote) source.note = sourceNote;
  }
  const vis = parseVisibility(read(fd, "visMode"), read(fd, "visRole"), read(fd, "visPeople"));
  if (!vis.ok) return vis;
  const groups = parseNames(read(fd, "groups"), "Группы");
  if (!groups.ok) return groups;
  const keys = parseWords(read(fd, "keys"), "Ключи");
  if (!keys.ok) return keys;
  const time = parseTime(fd);
  if (!time.ok) return time;
  const revalidate = parseRevalidate(read(fd, "revalidate"));
  if (!revalidate.ok) return revalidate;
  const core = parseNames(read(fd, "core"), "Ядро");
  if (!core.ok) return core;
  const interpretation = parseInterpretation(fd);
  if (!interpretation.ok) return interpretation;
  const disclosure = parseDisclosure(fd);
  if (!disclosure.ok) return disclosure;

  const fields: Record<string, unknown> = {};
  const put = (key: string, value: unknown, empty: boolean) => {
    if (mode === "create" && empty) return;
    fields[key] = empty ? null : value;
  };
  put("groups", groups.value, groups.value.length === 0);
  put("keys", keys.value, keys.value.length === 0);
  put("core", core.value, core.value.length === 0);
  put("visibility", vis.value ?? null, !vis.value);
  put("time", time.value ?? null, !time.value);
  put("revalidate", revalidate.value, !revalidate.value);
  put("interpretation", interpretation.value, interpretation.value.length === 0);
  put("disclosure", disclosure.value ?? null, !disclosure.value);
  if (mode === "replace") {
    const status = read(fd, "status");
    if (source && status === "pending") fields.status = "confirmed";
    if (!source && status === "confirmed") fields.status = "pending";
    fields.source = source ?? null;
  }
  return {
    ok: true,
    data: { text, source, fields, groupNames: [...groups.value, ...core.value] },
  };
}

export function buildGraph(input: {
  cards: Card[];
  groups: string[];
  principals: { slug: string; card?: string }[];
  includeEmptyGroups: boolean;
}): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const cardIds = new Set<string>();
  const groupFacts = new Map<string, string[]>();
  const addEdge = (edge: GraphEdge) => {
    const key = `${edge.kind}|${edge.from}|${edge.to}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push(edge);
  };

  for (const card of input.cards) {
    const id = `card:${card.slug}`;
    cardIds.add(card.slug);
    const live = (card.facts ?? []).filter((fact) => fact.status !== "deleted" && fact.status !== "rejected");
    nodes.push({
      id,
      kind: "card",
      label: card.name || card.slug,
      title: card.name || card.slug,
      href: `/admin/cards/${card.slug}`,
      lines: [
        { key: "type", label: "Тип", value: card.type },
        ...filled(cardSlots(card)),
        ...live.map((fact) => ({ key: `fact:${fact.id}`, label: "Факт", value: fact.text })),
      ],
    });
    for (const fact of live) {
      const fid = `fact:${fact.id}`;
      const label = fact.text.length > 48 ? `${fact.text.slice(0, 47)}…` : fact.text;
      const lines: Slot[] = [{ key: "status", label: "Статус", value: statusLabel(fact.status) }];
      if (fact.author) lines.push({ key: "author", label: "Автор", value: fact.author });
      lines.push(...filled(factSlots(fact)));
      nodes.push({
        id: fid,
        kind: "fact",
        label,
        title: fact.text,
        href: `/admin/cards/${card.slug}`,
        lines,
      });
      addEdge({ from: id, to: fid, kind: "fact" });
      const names = new Set([...(fact.groups ?? []), ...(fact.core ?? [])]);
      for (const name of names) {
        addEdge({ from: fid, to: `group:${name}`, kind: "group" });
        const texts = groupFacts.get(name) ?? [];
        texts.push(fact.text);
        groupFacts.set(name, texts);
      }
    }
  }

  const groupNames = new Set<string>(input.includeEmptyGroups ? input.groups : []);
  for (const edge of edges) {
    if (edge.kind === "group") groupNames.add(edge.to.slice("group:".length));
  }
  for (const name of groupNames) {
    const texts = groupFacts.get(name) ?? [];
    nodes.push({
      id: `group:${name}`,
      kind: "group",
      label: name,
      title: name,
      lines: texts.map((text, i) => ({ key: `fact-${i}`, label: "Факт", value: text })),
    });
  }

  const cardBySlug = new Map(input.cards.map((card) => [card.slug, card]));
  for (const principal of input.principals) {
    const own = principal.card ? cardBySlug.get(principal.card) : undefined;
    const visible = own && cardIds.has(own.slug) ? own : undefined;
    nodes.push({
      id: `person:${principal.slug}`,
      kind: "person",
      label: principal.slug,
      title: visible?.name || principal.slug,
      href: visible ? `/admin/cards/${visible.slug}` : "/admin/people",
      lines: visible
        ? [
            { key: "login", label: "Логин", value: principal.slug },
            { key: "card", label: "Карточка", value: visible.name || visible.slug },
          ]
        : [{ key: "login", label: "Логин", value: principal.slug }],
    });
    if (visible) addEdge({ from: `person:${principal.slug}`, to: `card:${visible.slug}`, kind: "own" });
  }

  return { nodes, edges };
}
