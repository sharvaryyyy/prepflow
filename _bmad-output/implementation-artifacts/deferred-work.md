- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-5-authorization-audit-log-and-activation-telemetry.md`
  summary: Restore the AD-13 attempt-timezone decision and Story 1.2 unresolved initial-readiness topic-set note to epic-1-context.md before Story 1.2 planning.
  evidence: The Story 1.5 refresh of epic-1-context.md omitted those two Story 1.2 details from the earlier cached context while leaving ReadinessScore averaging over active roadmap modules (which do not exist until Story 2.1).
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-3-seed-canonical-topic-taxonomy-and-diagnostic-item-set.md`
  summary: Wrap multi-table canonical seed upserts (`topic_modules`, `practice_items`, `practice_item_answer_keys`) in a single atomic DB transaction / RPC if seed corpus scales.
  evidence: `supabase/seed/canonical-content.ts:1063-1087` executes three sequential PostgREST upserts; safe today because dataset is validated upfront and re-runs are idempotent.
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-3-seed-canonical-topic-taxonomy-and-diagnostic-item-set.md`
  summary: Consider unifying `listDiagnosticPracticeItems` with a single-snapshot PostgREST inner join (`topic_modules!inner(id)`) or React `cache()` around `requireStudent()`/`listTopicModules()` if diagnostic reads see dynamic concurrent module publishing.
  evidence: `src/modules/practice/queries.ts:63-78` performs `listTopicModules()` and `practice_items` in two sequential reads, leaving a sub-millisecond concurrent publish window.
- source_spec: `c:\Users\SHARVARY\OneDrive\Desktop\prepflow\_bmad-output\implementation-artifacts\spec-1-3-seed-canonical-topic-taxonomy-and-diagnostic-item-set.md`
  summary: Evaluate adding DB-layer `email_confirmed_at is not null` gating to `topic_modules` and `practice_items` RLS `SELECT` policies if unconfirmed `authenticated` JWTs must be blocked at PostgREST level as well as server queries.
  evidence: `supabase/migrations/20261215000001_content_taxonomy.sql:52-56,115-129` allows any `authenticated` JWT while `requireStudent()` blocks unconfirmed emails at the app layer (and answer keys remain fully revoked).
