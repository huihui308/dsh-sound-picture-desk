# Series Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add first-class series containers to the sound-picture desk so the home page shows series and standalone projects, series pages list episodes, and new/existing projects can be assigned to a series.

**Architecture:** Add `state.series` plus `item.seriesId/episodeNo`. Reuse individual project records as episodes; series only stores shared defaults and identity. Extend the existing host route and React client without replacing the project pipeline.

**Tech Stack:** Node.js ESM, node:test, existing React.createElement client, existing state.json store.

**Spec:** `docs/superpowers/specs/2026-12-03-series-workspace-design.md`

## Global Constraints

- Keep every episode as a full project with its own media and publish data.
- Series settings are defaults, not live overrides.
- Old state must migrate to `series: []` without losing items or ideas.
- Existing `POST /create` behavior without `seriesId` must not change.
- Existing 385 tests must remain green.

## Review Focus

- Missing/legacy `state.series` must not crash `/state` or home rendering.
- Concurrent episode creation must not assign the same `episodeNo`.
- Missing series id must return a clear 404, not attach an orphan project.
- Existing project attach must preserve its files and render state.
- Home must not render an episode twice (once inside a series and once as standalone).

---

### Task 1: Store and migration

**Files:**
- Modify: `src/store.js`
- Test: `test/store-series.test.js`

**Interfaces:**
- Produces: `emptyState().series: []`
- Produces: `migrateState(raw).series: Series[]`
- Produces: `migrateState(raw).items[].seriesId?: string`, `episodeNo?: number`

- [ ] Write failing tests for legacy state migration and preservation of existing series assignments.
- [ ] Run `node --test test/store-series.test.js`; expect failure because `series` is absent.
- [ ] Add `series` normalization in `emptyState` and `migrateState`.
- [ ] Run the test file and full suite.

### Task 2: Series host routes and episode numbering

**Files:**
- Modify: `src/host.js`
- Test: `test/series-routes.test.js`

**Interfaces:**
- Produces: `POST /series` with `create | update | attach`
- Produces: `POST /create` accepts `seriesId`
- Produces: `itemView(item)` includes `seriesId`, `episodeNo`
- Produces: `GET /state` includes `series`

- [ ] Write failing HTTP tests for create/update/attach, series episode defaults, and sequential episode numbers.
- [ ] Run `node --test test/series-routes.test.js`; expect 404/unknown route failures.
- [ ] Implement series normalization, create/update/attach routes, and seriesId handling in `createItem`.
- [ ] Run the test file and full suite.

### Task 3: Client home and creation entries

**Files:**
- Modify: `client.js`
- Test: `test/client-series-ui.test.js`

**Interfaces:**
- Produces: `HomeView({ series, items, onOpenSeries, onCreate, onCreateSeries, onDelete })`
- Produces: `SeriesDialog({ initial, onSave, error, onClose, styles, structures })`
- Produces: `NewDialog` accepts `initialSeries`
- Produces: `__test.HomeView`, `__test.SeriesView`, `__test.SeriesDialog`

- [ ] Write failing render tests for series card, standalone-only project wall, and add-episode label.
- [ ] Run the test file; expect missing exports/rendered labels.
- [ ] Add `SeriesCard`, `HomeView` sections, `NewSeriesDialog`, and `NewDialog` series defaults.
- [ ] Run the test file and full suite.

### Task 4: Series detail page and attach existing project

**Files:**
- Modify: `client.js`
- Modify: `src/host.js`
- Test: `test/client-series-ui.test.js`
- Test: `test/series-routes.test.js`

- [ ] Write failing tests for series detail episode ordering, empty state, and attach dialog.
- [ ] Run the two targeted test files; expect missing components/routes.
- [ ] Add `SeriesView`, `AttachProjectDialog`, and wire open/add/edit/attach actions in `StoryDesk`.
- [ ] Run targeted tests and full suite.

### Task 5: Documentation and final verification

**Files:**
- Modify: `README.md`
- Modify: `docs/DETAIL.md`

- [ ] Document series creation, home grouping, series defaults, and episode assignment.
- [ ] Run `npm test`.
- [ ] Run `git diff --check`.
