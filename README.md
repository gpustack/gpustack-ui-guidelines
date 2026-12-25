# gpustack-ui-guidelines

Single source of truth for **GPUStack UI engineering standards, component usage catalog, visual design rules, Coding Agent skills, and GitHub PR review rules** shared across `gpustack-ui` and adopting GPUStack UI repositories (consuming `@gpustack/core-ui`).

## Repository Structure

```text
gpustack-ui-guidelines/
├── README.md
├── skills/                                   # Synced to target .claude/skills/ (+ .agents/skills/ symlinks)
│   ├── gpustack-ui-review/                   # Core engineering, component catalog, visual & pre-PR review
│   │   ├── SKILL.md
│   │   └── references/
│   │       ├── coding-standards.md           # React state/requests, layout, naming, module structure, tests, P0-P3
│   │       ├── component-catalog.yaml        # @gpustack/core-ui & gpustack-ui component selection guide
│   │       ├── tokens-and-controls.md        # 2-layer theme tokens, OKLCH red lines, spacing, radius, heights, Non-Goals
│   │       ├── tables-charts-and-surfaces.md # SealTable, pagination, typography, charts, monitoring, drawers, chat
│   │       └── grep-checks.md                # Fast mechanical red-line checks & verification commands
│   ├── create-crud-page/                     # Scaffolding list/table pages, drawers, and delete flows
│   │   └── SKILL.md
│   ├── form-patterns/                        # Cascading/dependent form state & race-safe resets
│   │   └── SKILL.md
│   └── visual-refinement/                    # Iterative visual audit & before/after browser verification
│       └── SKILL.md
├── opencodereview/
│   └── rule.json                             # Synced to .opencodereview/rule.json for org PR review bot
├── templates/
│   ├── sync-ui-guidelines.yml                # On-demand pull sync workflow for adopting UI repos (`workflow_dispatch`)
│   ├── code-review.yml                       # Caller workflow for gpustack/.github reusable code-review.yml
│   └── agents-snippet.md                     # Reference block to include in target repos' CLAUDE.md / AGENTS.md
├── scripts/
│   └── validate.mjs                          # Local validator (YAML, JSON, globs, links, catalog refs, sync dry-run)
└── .github/
    └── workflows/
        └── validate.yml                      # CI validation on PRs and pushes to main
```

## Included Skills

| Skill | Purpose |
| :--- | :--- |
| `gpustack-ui-review` | Single source of truth for UI engineering rules, `@gpustack/core-ui` component catalog, theme tokens, visual standards, and ranked `P0–P3` PR reviews. |
| `create-crud-page` | End-to-end checklist for adding a new list/CRUD page (`SealTable`, `useTableFetch`, `PageTools`/`FilterBar`, `FormDrawer`, `DeleteModal`, i18n, routes). |
| `form-patterns` | Cascading select state management (`form` vs `form.current`, no `list[0]` fallback, `undefined` resets, `sessionRef` race guards). |
| `visual-refinement` | Iterative visual review and before/after screenshot verification workflow for UI polish passes. |

## How It Works

1. **Edit in one place**: Update rules, component choices, or visual guidelines only in this public repository (`gpustack/gpustack-ui-guidelines`) and run `node scripts/validate.mjs`.
2. **On-demand pull sync into adopting UI repos**: Each adopting repository copies `templates/sync-ui-guidelines.yml` into `.github/workflows/sync-ui-guidelines.yml`. Whenever guidelines change, trigger it manually (Actions UI → **Run workflow**, or `gh workflow run sync-ui-guidelines.yml -R <owner/repo>`) to open or update a `chore/sync-ui-guidelines` PR syncing:
   - `skills/*` → `.claude/skills/*` (plus relative symlinks in `.agents/skills/*` for Codex / Antigravity discovery)
   - `opencodereview/rule.json` → `.opencodereview/rule.json`
   Because sync is pull-based from this public repository, adopting repositories need **no cross-repository PAT** and private repositories are never referenced here.
3. **Zero setup for contributors & forks**: Anyone cloning or forking an adopting repository gets the latest Coding Agent skills, component catalog, and PR review rules directly in the repository—no submodules, no manual installs, and no `.gitignore` friction.
4. **Org-level PR review**: Target repos pair `.opencodereview/rule.json` with `templates/code-review.yml` (which calls `gpustack/.github/.github/workflows/code-review.yml@main`).

## Local Development Preview (Before Pushing)

To test the skills locally across all GPUStack repos immediately:

```bash
for s in /Users/jialinkuang/Documents/work/gpustack-ui-guidelines/skills/*; do
  ln -sfn "$s" "$HOME/.agents/skills/$(basename "$s")"
done
```

## Maintenance Rules

- **Replace, don't append contradictions**: When a design decision changes, update the existing rule in place across the affected `references/*.md` file and `opencodereview/rule.json`.
- **Keep `component-catalog.yaml` verified**: Only cite component exports and reference file paths that exist in `@gpustack/core-ui` / `gpustack-ui`.
- **Record rule changes**: Add a concise entry to the Revision Log in `skills/gpustack-ui-review/SKILL.md`.

## External & Third-Party Skills Policy

- **Do not vendor third-party skills directly into `skills/`**: Generic design skills (e.g., aesthetic-first frontend generators) often conflict with GPUStack's Ant Design 6 design system, and framework-heavy packs (e.g., Next.js/RSC rules or Chrome 110+ APIs like `toSorted()`) introduce noise or break our `chrome80` build target.
- **Distill applicable rules instead**: When an external guide contains high-signal React SPA, accessibility, or UX practices that fit GPUStack's stack and browser targets, rewrite them concisely into our own `references/*.md` and `opencodereview/rule.json`.
- **Keep personal tooling skills local**: Workflow/environment skills (CLI helpers, workspace managers, etc.) stay in each developer's local environment (`~/.agents/skills`, `~/.claude/skills`, `~/.codex/skills`) rather than being synced to UI repositories.
- **Precedence**: If a developer runs any optional third-party review skill locally alongside these synced skills, `gpustack-ui-review` always takes precedence on any conflict.
