import { USE_MOCKS } from "../config";
import { http } from "../http";
import type { Language, Prompt, PromptCategory, PromptFilters } from "../types";
import { audit, languages, prompts } from "@/lib/mock/db";
import { fail, latency, notFound } from "@/lib/mock/util";
import { currentMockAdmin } from "./session";

type ContentAction =
  | "content.prompt_create"
  | "content.prompt_update"
  | "content.prompt_delete"
  | "content.prompt_reorder"
  | "content.language_create"
  | "content.language_update"
  | "content.language_delete"
  | "content.language_reorder";

function log(
  action: ContentAction,
  target: { type: string; id: string; label: string },
  meta: Record<string, unknown> | null = null,
) {
  const actor = currentMockAdmin();
  audit.unshift({
    id: `aud-live-${audit.length}`,
    action,
    actor: { id: actor.id, name: actor.name, role: actor.role },
    target,
    meta,
    ip: "203.0.113.4",
    createdAt: new Date().toISOString(),
  });
}

/* ---------------------------------- prompts ---------------------------------- */

export async function listPrompts(filters: PromptFilters): Promise<Prompt[]> {
  if (!USE_MOCKS) {
    const res = await http.get<{ items: Prompt[] }>("/content/prompts", {
      ...filters,
      limit: 50,
    });
    return res.items;
  }

  await latency(280);
  return prompts
    .filter((p) => {
      if (filters.q && !p.text.toLowerCase().includes(filters.q.toLowerCase())) return false;
      if (filters.category && p.category !== filters.category) return false;
      if (filters.active !== undefined && p.active !== filters.active) return false;
      return true;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function promptCategories(): Promise<PromptCategory[]> {
  if (!USE_MOCKS) return http.get<PromptCategory[]>("/content/prompts/categories");

  await latency(160);
  const map = new Map<string, PromptCategory>();
  for (const p of prompts) {
    const entry = map.get(p.category) ?? { category: p.category, count: 0, activeCount: 0 };
    entry.count++;
    if (p.active) entry.activeCount++;
    map.set(p.category, entry);
  }
  return [...map.values()];
}

/** The API derives the id from the text. A client-chosen primary key on shared reference
 *  data is how you end up with `prompt-1` and `prompt_1`, so the client never sends one. */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export async function createPrompt(input: {
  text: string;
  category: string;
  sortOrder?: number;
}): Promise<Prompt> {
  if (!USE_MOCKS) return http.post<Prompt>("/content/prompts", input);

  await latency(420);
  let id = slugify(input.text);
  if (!id) fail(400, "BAD_REQUEST", "Prompt text is required");
  let n = 1;
  while (prompts.some((p) => p.id === id)) id = `${slugify(input.text)}-${++n}`;

  const now = new Date().toISOString();
  const p: Prompt = {
    id,
    category: input.category,
    text: input.text,
    active: true,
    sortOrder: input.sortOrder ?? (prompts.length + 1) * 10,
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  prompts.push(p);
  log("content.prompt_create", { type: "prompt", id: p.id, label: p.text });
  return p;
}

export async function updatePrompt(
  id: string,
  patch: { text?: string; category?: string; active?: boolean; sortOrder?: number },
): Promise<Prompt> {
  if (!USE_MOCKS) return http.patch<Prompt>(`/content/prompts/${id}`, patch);

  await latency(340);
  const p = prompts.find((x) => x.id === id);
  if (!p) notFound("Prompt");

  const before = p.text;
  Object.assign(p, patch);
  p.updatedAt = new Date().toISOString();

  // A text change on an in-use prompt rewrites the question above existing answers, so
  // the before/after goes into the audit trail.
  const meta =
    patch.text && patch.text !== before && p.usageCount > 0
      ? { before, after: patch.text, usageCount: p.usageCount }
      : patch.active !== undefined
        ? { active: patch.active }
        : null;

  log("content.prompt_update", { type: "prompt", id: p.id, label: p.text }, meta);
  return p;
}

export async function deletePrompt(id: string): Promise<void> {
  if (!USE_MOCKS) {
    await http.del<void>(`/content/prompts/${id}`);
    return;
  }

  await latency(320);
  const i = prompts.findIndex((x) => x.id === id);
  if (i === -1) notFound("Prompt");
  const p = prompts[i]!;

  // Deleting would orphan every answer pointing at it. Deactivate is the safe path.
  if (p.usageCount > 0) {
    fail(
      409,
      "CONTENT_IN_USE",
      `${p.usageCount.toLocaleString()} users have answered this prompt`,
    );
  }
  log("content.prompt_delete", { type: "prompt", id: p.id, label: p.text });
  prompts.splice(i, 1);
}

export async function reorderPrompts(ids: string[]): Promise<Prompt[]> {
  if (!USE_MOCKS) return http.post<Prompt[]>("/content/prompts/reorder", { ids });

  await latency(300);
  ids.forEach((id, index) => {
    const p = prompts.find((x) => x.id === id);
    if (p) p.sortOrder = (index + 1) * 10;
  });
  log("content.prompt_reorder", { type: "prompt", id: ids[0] ?? "", label: "Reordered" }, {
    count: ids.length,
  });
  return prompts.sort((a, b) => a.sortOrder - b.sortOrder);
}

/* --------------------------------- languages --------------------------------- */

/**
 * Not paginated on purpose: around 100 rows, and an admin needs to see all of them to
 * reorder. The API caps this at 500 rows before it must paginate.
 */
export async function listLanguages(q?: string, active?: boolean): Promise<Language[]> {
  if (!USE_MOCKS) {
    const res = await http.get<{ items: Language[] }>("/content/languages", { q, active });
    return res.items;
  }

  await latency(260);
  return languages
    .filter((l) => {
      if (q) {
        const needle = q.toLowerCase();
        const hit =
          l.name.toLowerCase().includes(needle) ||
          l.code.toLowerCase().includes(needle) ||
          (l.nativeName ?? "").toLowerCase().includes(needle);
        if (!hit) return false;
      }
      if (active !== undefined && l.active !== active) return false;
      return true;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function createLanguage(input: {
  code: string;
  name: string;
  nativeName?: string | null;
  sortOrder?: number;
}): Promise<Language> {
  if (!USE_MOCKS) return http.post<Language>("/content/languages", input);

  await latency(400);
  const code = input.code.trim().toLowerCase();
  if (!/^[a-z]{2,5}$/.test(code)) {
    fail(400, "BAD_REQUEST", "Code must be 2 to 5 lowercase letters");
  }
  if (languages.some((l) => l.code === code)) {
    fail(409, "CONTENT_CODE_TAKEN", "That language code already exists");
  }
  const l: Language = {
    code,
    name: input.name,
    nativeName: input.nativeName ?? null,
    active: true,
    sortOrder: input.sortOrder ?? (languages.length + 1) * 10,
    usageCount: 0,
  };
  languages.push(l);
  log("content.language_create", { type: "language", id: l.code, label: l.name });
  return l;
}

export async function updateLanguage(
  code: string,
  patch: { name?: string; nativeName?: string | null; active?: boolean; sortOrder?: number },
): Promise<Language> {
  if (!USE_MOCKS) return http.patch<Language>(`/content/languages/${code}`, patch);

  await latency(320);
  const l = languages.find((x) => x.code === code);
  if (!l) notFound("Language");
  Object.assign(l, patch);
  log(
    "content.language_update",
    { type: "language", id: l.code, label: l.name },
    patch.active !== undefined ? { active: patch.active } : null,
  );
  return l;
}

export async function deleteLanguage(code: string): Promise<void> {
  if (!USE_MOCKS) {
    await http.del<void>(`/content/languages/${code}`);
    return;
  }

  await latency(320);
  const i = languages.findIndex((x) => x.code === code);
  if (i === -1) notFound("Language");
  const l = languages[i]!;
  if (l.usageCount > 0) {
    fail(
      409,
      "CONTENT_IN_USE",
      `${l.usageCount.toLocaleString()} users have selected this language`,
    );
  }
  log("content.language_delete", { type: "language", id: l.code, label: l.name });
  languages.splice(i, 1);
}

export async function reorderLanguages(codes: string[]): Promise<Language[]> {
  if (!USE_MOCKS) return http.post<Language[]>("/content/languages/reorder", { codes });

  await latency(300);
  codes.forEach((code, index) => {
    const l = languages.find((x) => x.code === code);
    if (l) l.sortOrder = (index + 1) * 10;
  });
  log(
    "content.language_reorder",
    { type: "language", id: codes[0] ?? "", label: "Reordered" },
    { count: codes.length },
  );
  return languages.sort((a, b) => a.sortOrder - b.sortOrder);
}
