import type { Summary } from "virtual:blog";

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase();
}

export function searchPosts(
  posts: Summary[],
  bodies: Record<string, string> | null | undefined,
  query: string,
  tags: string[],
) {
  const terms = [...new Set(normalize(query).split(/\s+/).filter(Boolean))];
  const filtered = posts.filter((post) =>
    tags.every((id) => post.tags.some((tag) => tag.id === id)),
  );
  if (!terms.length) return filtered;
  const matches = [];
  for (const post of filtered) {
    const fields = [
      post.title,
      post.tags.map((tag) => tag.name).join(" "),
      post.description,
      bodies?.[post.slug] ?? "",
    ].map(normalize);
    let score = 0;
    for (const term of terms) {
      const field = fields.findIndex((value) => value.includes(term));
      if (field < 0) {
        score = -1;
        break;
      }
      score += fields.length - field;
    }
    if (score >= 0) matches.push({ post, score });
  }
  // Stable sorting preserves the publication order for equally relevant results.
  return matches.sort((a, b) => b.score - a.score).map((match) => match.post);
}
