// Rebuilds the generated parts of docs/project/ from the SQL itself, so the
// database and API reference can't drift from what the migrations make.
// Run it after adding a migration:  node scripts/docs-reference.mjs
//
// It replays supabase/migrations/ in filename order and keeps the final
// shape of every table (columns, checks, policies, triggers), every
// function (arguments, return type, grants, the migration that last
// defined it) and what each file added. The results replace whatever sits
// between <!-- GEN:<name> --> and <!-- /GEN:<name> --> in the docs; the
// hand-written text around those markers is left alone.
//
// It reads SQL with regular expressions, not a real parser - good enough
// for how these migrations are written. Check the output after a migration
// that does something unusual.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const migrations = `${root}supabase/migrations`;
const docs = `${root}docs/project`;
const files = readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort();
const number = (f) => f.slice(10, 14);

const tables = {};
const fns = {};
const triggers = {};
const perFile = {};
const cronJobs = {};

// ---- reading SQL ----------------------------------------------------------

const stripComments = (s) => s.replace(/--[^\n]*/g, "");

/** The text inside the parenthesis that opens at `at`, and where it ends. */
function parenBody(src, at) {
  let depth = 0;
  let quoted = false;
  let start = -1;
  for (let i = at; i < src.length; i++) {
    const ch = src[i];
    if (ch === "'") quoted = !quoted;
    if (quoted) continue;
    if (ch === "(") {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (ch === ")" && --depth === 0) {
      return { text: src.slice(start, i), end: i + 1 };
    }
  }
  return null;
}

/** Splits on commas that aren't inside brackets or quotes. */
function splitTop(s) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let cur = "";
  for (const ch of s) {
    if (ch === "'") quoted = !quoted;
    if (!quoted && ch === "(") depth++;
    if (!quoted && ch === ")") depth--;
    if (!quoted && ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** The run of `--` lines right above `index` in the raw file, as one line. */
function commentAbove(raw, index) {
  const lines = raw.slice(0, index).split("\n");
  lines.pop();
  const block = [];
  while (lines.length && /^\s*--/.test(lines[lines.length - 1])) block.unshift(lines.pop());
  return block
    .map((l) => l.replace(/^\s*-- ?/, ""))
    .filter((l) => !/^[-=\s]{5,}$/.test(l))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The file's opening comment block, as paragraphs. */
function headerOf(raw) {
  const lines = raw.split("\n");
  const out = [];
  let rules = 0;
  for (const line of lines) {
    if (!/^\s*--/.test(line)) break;
    const text = line.replace(/^\s*-- ?/, "");
    if (/^[=]{10,}/.test(text.trim())) {
      if (++rules >= 3) break;
      continue;
    }
    out.push(text);
  }
  return out;
}

const CONSTRAINT = /^(constraint|primary key|unique|check|foreign key|exclude)\b/i;
const table = (name, m) => (tables[name] ??= { from: m, cols: {}, checks: [], policies: new Map(), rls: false });

for (const f of files) {
  const raw = readFileSync(`${migrations}/${f}`, "utf8");
  const m = number(f);
  const src = stripComments(raw);
  const added = (perFile[f] = { m, header: headerOf(raw), tables: [], columns: [], functions: [], triggers: [], policies: 0, cron: [] });

  for (const t of src.matchAll(/create table (?:if not exists )?public\.([a-z_0-9]+)\s*\(/gi)) {
    const body = parenBody(src, t.index + t[0].length - 1);
    if (!body) continue;
    const tb = table(t[1], m);
    if (tb.from === m && !added.tables.includes(t[1])) added.tables.push(t[1]);
    for (const part of splitTop(body.text)) {
      if (CONSTRAINT.test(part)) tb.checks.push(part);
      else {
        const [col, ...rest] = part.split(" ");
        tb.cols[col] ??= { def: rest.join(" "), from: m };
      }
    }
  }

  for (const a of src.matchAll(/alter table (?:if exists )?(?:only )?public\.([a-z_0-9]+)\s+([^;]+);/gi)) {
    const tb = tables[a[1]];
    if (!tb) continue;
    for (const part of splitTop(a[2])) {
      let x;
      if ((x = part.match(/^add column (?:if not exists )?([a-z_0-9]+) (.+)$/i))) {
        if (!tb.cols[x[1]]) {
          tb.cols[x[1]] = { def: x[2], from: m };
          added.columns.push(`${a[1]}.${x[1]}`);
        }
      } else if ((x = part.match(/^drop column (?:if exists )?([a-z_0-9]+)/i))) {
        delete tb.cols[x[1]];
      } else if ((x = part.match(/^alter column ([a-z_0-9]+) set default (.+)$/i)) && tb.cols[x[1]]) {
        const c = tb.cols[x[1]];
        c.def = /\bdefault\b/i.test(c.def)
          ? c.def.replace(/\bdefault ('[^']*'|[^ ]+)/i, `default ${x[2]}`)
          : `${c.def} default ${x[2]}`;
      } else if ((x = part.match(/^drop constraint (?:if exists )?([a-z_0-9]+)/i))) {
        tb.checks = tb.checks.filter((c) => !c.includes(x[1]));
        // An unnamed column check gets the name <table>_<column>_check;
        // dropping it means the rule written beside the column is gone.
        const col = x[1].match(new RegExp(`^${a[1]}_([a-z_0-9]+)_check$`));
        if (col && tb.cols[col[1]]) tb.cols[col[1]].def = tb.cols[col[1]].def.replace(/\s*check\s*\(.*\)\s*$/i, "");
      } else if ((x = part.match(/^add constraint ([a-z_0-9]+) (.+)$/i))) {
        tb.checks = tb.checks.filter((c) => !c.includes(x[1]));
        tb.checks.push(`constraint ${x[1]} ${x[2]}`);
      } else if (/^enable row level security/i.test(part)) tb.rls = true;
    }
  }

  // In file order: most files drop a policy just before re-creating it.
  for (const p of src.matchAll(/(create|drop) policy (?:if exists )?"?([^"\n]+?)"?\s+on\s+public\.([a-z_0-9]+)([\s\S]*?);/gi)) {
    if (p[1].toLowerCase() === "drop") {
      tables[p[3]]?.policies.delete(p[2]);
      continue;
    }
    const rest = p[4].replace(/\s+/g, " ");
    const cmd = (rest.match(/\bfor (select|insert|update|delete|all)\b/i) || [, "all"])[1].toLowerCase();
    const to = (rest.match(/\bto ([a-z_, ]+?)(?: using| with|$)/i) || [, "public"])[1].trim();
    table(p[3], m).policies.set(p[2], { cmd, to, from: m });
    added.policies++;
  }

  for (const d of src.matchAll(/drop function (?:if exists )?public\.([a-z_0-9]+)/gi)) {
    if (fns[d[1]]) fns[d[1]].droppedIn = m;
  }
  for (const fn of src.matchAll(/create (?:or replace )?function public\.([a-z_0-9]+)\s*\(/gi)) {
    const name = fn[1];
    const body = parenBody(src, fn.index + fn[0].length - 1);
    if (!body) continue;
    const after = src.slice(body.end, body.end + 800);
    const returns = (after.match(/^\s*returns\s+([\s\S]+?)\s+(?:language|as|security|stable|immutable|volatile|set)\b/i) || [, ""])[1];
    const at = raw.search(new RegExp(`create (?:or replace )?function public\\.${name}\\s*\\(`, "i"));
    const prev = fns[name];
    fns[name] = {
      args: body.text.replace(/\s+/g, " ").trim(),
      returns: returns.replace(/\s+/g, " ").trim(),
      from: m,
      definer: /security definer/i.test(after.slice(0, 400)),
      comments: [...(prev?.comments ?? []), at > 0 ? commentAbove(raw, at) : ""],
      grants: prev?.grants ?? new Set(),
      revoked: prev?.revoked ?? new Set(),
      history: [...new Set([...(prev?.history ?? []), m])],
    };
    if (!added.functions.includes(name)) added.functions.push(name);
  }
  for (const g of src.matchAll(/grant execute on function public\.([a-z_0-9]+)\s*\([^)]*\)\s+to\s+([a-z_, ]+)/gi)) {
    for (const r of g[2].split(",")) fns[g[1]]?.grants.add(r.trim());
  }
  for (const r of src.matchAll(/revoke (?:all|execute) on function public\.([a-z_0-9]+)\s*\([^)]*\)\s+from\s+([a-z_, ]+)/gi)) {
    for (const x of r[2].split(",")) {
      fns[r[1]]?.grants.delete(x.trim());
      fns[r[1]]?.revoked.add(x.trim());
    }
  }

  for (const t of src.matchAll(/(create (?:or replace )?(?:constraint )?trigger|drop trigger (?:if exists )?)\s*([a-z_0-9]+)\s+([\s\S]+?)(?:;|execute (?:function|procedure) public\.([a-z_0-9]+))/gi)) {
    if (/^drop/i.test(t[1])) {
      const on = t[3].match(/^on public\.([a-z_0-9]+)/i);
      if (on) delete triggers[`${t[2]}@${on[1]}`];
      continue;
    }
    const on = t[3].match(/^([\s\S]+?)\s+on\s+public\.([a-z_0-9]+)/i);
    if (!on || !t[4]) continue;
    triggers[`${t[2]}@${on[2]}`] = { name: t[2], when: on[1].replace(/\s+/g, " ").toLowerCase(), table: on[2], fn: t[4], from: m };
    added.triggers.push(`${t[2]} on ${on[2]}`);
  }

  for (const c of src.matchAll(/cron\.schedule\(\s*'([^']+)',\s*'([^']+)'/gi)) {
    cronJobs[c[1]] = { schedule: c[2], from: m };
    added.cron.push(c[1]);
  }
}

// ---- where the app calls each RPC ----------------------------------------

const callers = {};
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) scan(path);
    else if (/\.(ts|tsx|java)$/.test(entry.name)) {
      const text = readFileSync(path, "utf8");
      for (const call of text.matchAll(/\.rpc\(\s*["']([a-z_0-9]+)["']|rpc\/([a-z_0-9]+)/g)) {
        const name = call[1] || call[2];
        const before = text.slice(0, call.index);
        const fn = [...before.matchAll(/export (?:async )?function ([A-Za-z0-9_]+)|export const ([A-Za-z0-9_]+)\s*=|(?:public|private)\s+[\w<>]+\s+(\w+)\s*\(/g)].pop();
        const where = `\`${path.slice(root.length)}\`${fn ? ` → \`${fn[1] || fn[2] || fn[3]}\`` : ""}`;
        (callers[name] ??= new Set()).add(where);
      }
    }
  }
}
scan(`${root}src`);
scan(`${root}android/app/src/main/java`);

// ---- writing markdown ----------------------------------------------------

const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const short = (s, n = 160) => (s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);
const describe = (f) =>
  [...f.comments].reverse().find((c) => c.length > 15 && !/\(latest:|^latest:/i.test(c)) ?? "";
const area = {
  People: ["profiles", "profile_contacts", "profile_locations", "skills", "user_skills", "availability", "certificates", "member_number_counters", "referrals"],
  "Sign-in": ["account_pins", "auth_email_codes"],
  Work: ["work_engagements", "bids", "reviews", "job_posts", "job_offers", "job_post_places", "job_post_moderation", "contact_calls", "call_deals"],
  Social: ["friendships", "messages", "message_reactions", "presence", "blocked_users"],
  Alerts: ["notifications", "notification_deliveries", "notification_prefs", "alert_devices", "notices", "marketing_contact_syncs", "welcome_senders"],
  Money: ["payment_methods", "fee_charges", "fee_payments", "bs_months"],
  "Trust and staff": ["staff_roles", "profile_verifications", "skill_verifications", "kyc_submissions", "kyc_documents", "profile_suspensions", "reports", "investor_interests"],
  Settings: ["app_settings"],
};
const placed = new Set(Object.values(area).flat());
const leftover = Object.keys(tables).filter((t) => !placed.has(t));
if (leftover.length) area.Other = leftover;

function tablesSection() {
  const out = [];
  for (const [group, names] of Object.entries(area)) {
    out.push(`### ${group}\n`);
    for (const name of names.filter((n) => tables[n])) {
      const t = tables[name];
      out.push(`#### \`${name}\`\n`);
      out.push(`Created in \`${t.from}\` · RLS ${t.rls ? "on" : "see note"} · ${t.policies.size} policies\n`);
      out.push("| Column | Type and rules | Added in |\n|---|---|---|");
      for (const [col, c] of Object.entries(t.cols)) out.push(`| \`${col}\` | ${cell(short(c.def, 220))} | ${c.from} |`);
      if (t.checks.length) out.push(`\nTable rules: ${t.checks.map((c) => `\`${cell(short(c, 200))}\``).join(" · ")}`);
      if (t.policies.size) {
        out.push(`\nPolicies: ${[...t.policies].map(([p, v]) => `\`${p}\` (${v.cmd}, ${v.to})`).join(" · ")}`);
      }
      const trg = Object.values(triggers).filter((x) => x.table === name);
      if (trg.length) out.push(`\nTriggers: ${trg.map((x) => `\`${x.name}\` ${x.when} → \`${x.fn}()\``).join(" · ")}`);
      out.push("");
    }
  }
  return out.join("\n");
}

function cronSection() {
  const out = ["| Job | Schedule (UTC) | Set up in |", "|---|---|---|"];
  for (const [name, c] of Object.entries(cronJobs)) out.push(`| \`${name}\` | \`${c.schedule}\` | ${c.from} |`);
  return out.join("\n");
}

const live = Object.entries(fns).filter(([, f]) => !f.droppedIn || f.history.at(-1) > f.droppedIn);
const isTriggerFn = (f) => /^trigger$/i.test(f.returns) || /^event_trigger$/i.test(f.returns);
// Supabase gives every new function to anon and authenticated unless a
// migration revokes it, so "no grant" alone doesn't mean private.
const who = (f) => {
  const g = [...f.grants];
  if (g.includes("anon")) return "everyone";
  if (g.includes("authenticated")) return "signed in";
  if (g.length) return g.join(", ");
  if (f.revoked.has("anon") || f.revoked.has("public")) return "server only";
  return "open by default";
};

function rpcSection() {
  const out = [];
  const called = live.filter(([n]) => callers[n]).sort(([a], [b]) => a.localeCompare(b));
  out.push(`${called.length} functions are called by the app or the Android background job.\n`);
  for (const [name, f] of called) {
    out.push(`#### \`${name}\`\n`);
    out.push("```sql");
    out.push(`${name}(${f.args.replace(/, (?=p_|[a-z_]+ [a-z])/g, ",\n    ")})`);
    out.push(`returns ${f.returns}`);
    out.push("```\n");
    out.push(`| | |\n|---|---|`);
    out.push(`| Who can call | ${who(f)} |`);
    out.push(`| Runs as | ${f.definer ? "owner (security definer); checks the caller itself" : "the caller, under RLS"} |`);
    out.push(`| Defined in | ${f.history.join(" → ")} (latest \`${f.from}\`) |`);
    out.push(`| Called from | ${[...callers[name]].join("<br>")} |`);
    const d = describe(f);
    if (d) out.push(`| Notes from the SQL | ${cell(short(d, 600))} |`);
    out.push("");
  }
  return out.join("\n");
}

function internalSection() {
  const out = ["| Function | Arguments → returns | Who | Latest | Notes from the SQL |", "|---|---|---|---|---|"];
  const rest = live.filter(([n, f]) => !callers[n] && !isTriggerFn(f)).sort(([a], [b]) => a.localeCompare(b));
  for (const [name, f] of rest) {
    out.push(`| \`${name}\` | \`(${cell(short(f.args, 120))})\` → \`${cell(short(f.returns, 60))}\` | ${who(f)} | ${f.from} | ${cell(short(describe(f), 220))} |`);
  }
  return out.join("\n");
}

function triggerSection() {
  const out = ["| Trigger | On | When | Runs | Latest |", "|---|---|---|---|---|"];
  for (const t of Object.values(triggers).sort((a, b) => a.table.localeCompare(b.table) || a.name.localeCompare(b.name))) {
    out.push(`| \`${t.name}\` | \`${t.table}\` | ${t.when} | \`${t.fn}()\` | ${fns[t.fn]?.from ?? t.from} |`);
  }
  return out.join("\n");
}

function migrationsSection() {
  const out = [];
  for (const [file, a] of Object.entries(perFile)) {
    const title = (a.header.find((l) => l.includes("::")) || file).replace(/^Duleko MVP :: /, "").trim();
    out.push(`### ${title}\n`);
    out.push(`\`${file}\`\n`);
    const facts = [];
    if (a.tables.length) facts.push(`**New tables:** ${a.tables.map((t) => `\`${t}\``).join(", ")}`);
    if (a.columns.length) facts.push(`**New columns:** ${a.columns.map((t) => `\`${t}\``).join(", ")}`);
    const newFns = a.functions.filter((n) => fns[n] && fns[n].history[0] === a.m);
    const changed = a.functions.filter((n) => !newFns.includes(n));
    if (newFns.length) facts.push(`**New functions:** ${newFns.map((t) => `\`${t}\``).join(", ")}`);
    if (changed.length) facts.push(`**Replaced functions:** ${changed.map((t) => `\`${t}\``).join(", ")}`);
    if (a.triggers.length) facts.push(`**Triggers:** ${a.triggers.map((t) => `\`${t}\``).join(", ")}`);
    if (a.policies) facts.push(`**Policies written:** ${a.policies}`);
    if (a.cron.length) facts.push(`**Cron jobs:** ${a.cron.map((t) => `\`${t}\``).join(", ")}`);
    out.push(facts.length ? facts.map((x) => `- ${x}`).join("\n") : "- Data or text only, no schema change");
    const body = a.header.filter((l) => !l.includes("::")).join("\n").trim();
    if (body) {
      out.push("\n<details><summary>What the file says about itself</summary>\n");
      out.push("```text");
      out.push(body.replace(/```/g, "'''"));
      out.push("```\n</details>");
    }
    out.push("");
  }
  return out.join("\n");
}

function statsSection() {
  const policies = Object.values(tables).reduce((n, t) => n + t.policies.size, 0);
  return [
    "| Migrations | Tables | Functions | Called by the app | Triggers | Policies | Cron jobs in migrations |",
    "|---|---|---|---|---|---|---|",
    `| ${files.length} | ${Object.keys(tables).length} | ${live.length} | ${live.filter(([n]) => callers[n]).length} | ${Object.keys(triggers).length} | ${policies} | ${Object.keys(cronJobs).length} |`,
  ].join("\n");
}

const sections = {
  stats: statsSection(),
  tables: tablesSection(),
  cron: cronSection(),
  rpcs: rpcSection(),
  internal: internalSection(),
  triggers: triggerSection(),
  migrations: migrationsSection(),
};

for (const file of readdirSync(docs).filter((f) => f.endsWith(".md"))) {
  const path = `${docs}/${file}`;
  const text = readFileSync(path, "utf8");
  const next = text.replace(/<!-- GEN:([a-z]+) -->[\s\S]*?<!-- \/GEN:\1 -->/g, (whole, name) =>
    sections[name] === undefined ? whole : `<!-- GEN:${name} -->\n${sections[name]}\n<!-- /GEN:${name} -->`,
  );
  if (next !== text) {
    writeFileSync(path, next);
    console.log(`updated docs/project/${file}`);
  }
}
