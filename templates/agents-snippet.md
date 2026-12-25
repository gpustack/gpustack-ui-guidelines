# Snippet for CLAUDE.md / AGENTS.md in Adopting UI Repositories

Add the following section to the target repository's `CLAUDE.md` / `AGENTS.md` once `gpustack-ui-guidelines` has been synced into `.claude/skills/` (with `.agents/skills/` symlinks):

```markdown
## Shared UI Guidelines (synced from `gpustack/gpustack-ui-guidelines`)

- **Coding standards & state/request rules**: @./.claude/skills/gpustack-ui-review/references/coding-standards.md
- **Component usage catalog (`@gpustack/core-ui` & `gpustack-ui`)**: consult `.claude/skills/gpustack-ui-review/references/component-catalog.yaml` before adding new components or picking between wrappers.
- **Synced skills** (available in `.claude/skills/` and `.agents/skills/`):
  - `gpustack-ui-review` — UI design checks, token/table/chart/chat rules, and pre-PR self-reviews.
  - `create-crud-page` — scaffolding list/table CRUD pages, drawers, and delete flows.
  - `form-patterns` — cascading/dependent form state and race-safe resets.
  - `visual-refinement` — iterative visual polish and before/after browser inspection.
- Do not edit synced files under `.claude/skills/{gpustack-ui-review,create-crud-page,form-patterns,visual-refinement}/`, `.agents/skills/`, or `.opencodereview/rule.json` directly here — update `gpustack/gpustack-ui-guidelines` instead.
```
