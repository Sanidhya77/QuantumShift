# Migration assistance · pre-change protocol

Starting revision `1f86f6e`. Freeze the six new synthetic [profiles](profiles.json) and all 16 [labels](labels.json) before changing the assistant. Labels use the existing [countdown model](../q8/reference.mjs) without invoking the runtime. Codex knows the design and authored these cases. This is internal verification, with no claim of external independence.

Keep the [original suggestion function](baseline.mjs) for evaluation only, with its relative import adjusted. Run it and the new assistant against the same submitted reviews. Keep the 20 Q8 cases and 22 extended timing cases separate from the fresh group. Check the historical scorecards against the original assistant. Preserve known unsuccessful proposals.

- Require the owner, target, HTTP limit, timing inputs and coverage to stay fixed. Only a later rollback second within the inclusive deadline may change. Test each proposal with the unmodified verifier. Compare every submitted and retested history against the countdown reference and require all policy controls.
- Count proposed changes, passing and blocked retests, edits on ready or incomplete plans, missed feasible timing corrections and extra seconds beyond the earliest feasible integer. Sum extra seconds across successful proposals only. A known conflict must remain blocked with no proposed change. Missing evidence requires abstention.
- For every distinct new passing correction, independently replay the preceding second and confirm the limiting history still fails. Do not count these boundary checks as additional submissions. Report differences and exclusions. A timing result applies only to the reference consumer schedule with whole seconds.
- No new credentials, deployment, writes to policy or changes to approval behavior. Keep AI optional and outside the decision path.
