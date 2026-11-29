// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
export interface Brand {
  /** Stable id, used by the `icon` frontmatter field. */
  id: string;
  /** Display name, used as the accessible label where the logo stands alone. */
  name: string;
  /** Names a heading may start with. The id and name always match. */
  aliases: readonly string[];
  /** Artwork for the light theme. */
  light: string;
  /** Artwork for the dark theme, when the light artwork would vanish on a dark background. */
  dark?: string;
  /**
   * Whether the owner's published policy lets third parties show this logo without asking first:
   * `permitted` (conditions such as attribution, a link or click-through terms included), or `restricted`
   * when it needs permission, a licence or a written agreement. Only `permitted` logos show under the
   * default policy.
   */
  usage: 'permitted' | 'restricted';
}

/** Which logos a collection shows. */
export type BrandPolicy = 'permitted' | 'all' | 'none';

function allowed(brand: Brand | undefined, policy: BrandPolicy): Brand | undefined {
  if (!brand || policy === 'none') return undefined;
  return policy === 'all' || brand.usage === 'permitted' ? brand : undefined;
}

/** The brand with this id, when the policy lets it show. */
export function brandById(brands: readonly Brand[], id: string | undefined, policy: BrandPolicy = 'permitted'): Brand | undefined {
  return allowed(id ? brands.find(brand => brand.id === id.trim().toLowerCase()) : undefined, policy);
}

/**
 * The brand a heading is about: its text starts with a brand name that ends at a word break. A hyphen
 * is not a break, so "Kubernetes-only variables" or "docker-init" (a component) keep a plain heading.
 */
export function brandForHeading(brands: readonly Brand[], text: string, policy: BrandPolicy = 'permitted'): Brand | undefined {
  const heading = text.trim().toLowerCase();
  // Longest names first, so a name that starts with another one wins over it.
  const match = brands.flatMap(brand => [brand.name, ...brand.aliases].map(name => ({ name: name.toLowerCase(), brand })))
    .sort((a, b) => b.name.length - a.name.length)
    .find(({ name }) => heading.startsWith(name) && /^(?:$|[\s:,/(])/.test(heading.slice(name.length)));
  return allowed(match?.brand, policy);
}
