/**
 * Maps trade keywords (from worker headlines) to service category slugs.
 * Used both when displaying worker cards (to guess categoryId from headline)
 * and at worker signup (to pre-populate category_ids in the DB).
 */
const KEYWORD_TO_SLUG: Array<[RegExp, string]> = [
  [/plombier|plombi/i,                      "plumbing"   ],
  [/électricien|electricien|électro/i,       "electricity"],
  [/menuisier|menuisi|charpentier/i,         "carpentry"  ],
  [/peintre|peinture/i,                      "painting"   ],
  [/maçon|macon|maçonnerie/i,                "masonry"    ],
  [/nettoyage|nettoyeur|surface|ménage/i,    "cleaning"   ],
];

export function inferCategorySlug(headline: string | null | undefined): string | undefined {
  if (!headline) return undefined;
  for (const [pattern, slug] of KEYWORD_TO_SLUG) {
    if (pattern.test(headline)) return slug;
  }
  return undefined;
}
