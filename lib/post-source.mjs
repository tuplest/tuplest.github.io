import { parse } from "yaml";

export function readPost(raw, { preview = false } = {}) {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);
  if (!match && !preview) throw new Error("Missing YAML front matter between --- lines.");
  const fields = match ? parse(match[1]) ?? {} : {};
  const { title, date, category, tags = [], desc = fields.summary ?? "", draft = false, private: isPrivate = false } = fields;
  if (typeof draft !== "boolean" || typeof isPrivate !== "boolean") {
    throw new Error("draft and private must be true or false.");
  }
  if (!preview && !draft && !isPrivate) {
    for (const [key, value] of Object.entries({ title, date, category })) {
      if (typeof value !== "string" || !value.trim()) throw new Error(key + " must be a non-empty string.");
    }
    const day = new Date(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime()) || !day.toISOString().startsWith(date + "T")) {
      throw new Error("date must be a valid YYYY-MM-DD calendar date.");
    }
    if (!Array.isArray(tags) || tags.some(tag => typeof tag !== "string" || !tag.trim())) {
      throw new Error("tags must be a list of non-empty strings.");
    }
    if (typeof desc !== "string") throw new Error("desc must be a string.");
  }
  return { metadata: { title, date, category, tags, desc, draft, isPrivate }, body: match ? raw.slice(match[0].length) : raw };
}
