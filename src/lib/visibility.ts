export type Visibility = {
  mode?: string;
  role?: string;
  principals?: string[];
};

type FactView = { visibility?: Visibility; author?: string };
type CardView = { slug: string; defaults?: { visibility?: Visibility } };

/** Same predicate the brain uses when it assembles context. */
export function resolveVisibility(fact: FactView, card: CardView): Visibility {
  if (fact.visibility?.mode) return fact.visibility;
  const fallback = card.defaults?.visibility;
  if (fallback?.mode) return fallback;
  return { mode: "owner" };
}

export function factOwner(fact: FactView, cardSlug: string): string {
  if (fact.author) return fact.author;
  return cardSlug;
}

export function visibilityAllows(
  vis: Visibility,
  principal: string,
  roles: string[],
  owner: string,
): boolean {
  switch (vis.mode) {
    case "everyone":
    case "":
    case undefined:
      return true;
    case "owner":
      return principal === owner;
    case "role":
      return Boolean(vis.role && roles.includes(vis.role));
    case "list":
      return Boolean(vis.principals?.includes(principal));
    default:
      return false;
  }
}

export function factVisibleTo(
  fact: FactView,
  card: CardView,
  principal: string,
  roles: string[],
): boolean {
  const vis = resolveVisibility(fact, card);
  return visibilityAllows(vis, principal, roles, factOwner(fact, card.slug));
}
