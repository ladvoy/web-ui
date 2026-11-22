import type { BrainClient } from "./brain-client";
import type { Config } from "./config";

export async function isChildPrincipal(brain: BrainClient, slug: string): Promise<boolean> {
  const roles = await brain.listRoles();
  const children = roles.find((r) => r.name === "children");
  return Boolean(children?.members.includes(slug));
}

export function verifyPrincipalPin(cfg: Config, slug: string, pin: string | undefined): boolean {
  const expected = cfg.principalPins[slug.toLowerCase()];
  if (!expected) return false;
  return pin === expected;
}
