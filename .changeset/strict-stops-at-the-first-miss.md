---
'@vosjs/render-core': minor
'@vosjs/cli': minor
---

`vos record --strict` and `vos create --strict` stop the take at the first step that is skipped: a selector that never appeared, an `expect` that never held, a download that never came, a paste that could not be made. Before, the take ran every remaining step, each waiting out its own miss (8 s for a selector), and only failed at the end; the steps after a miss were written for the page that step would have left, so a script with twenty of them spent minutes on a take that was already thrown away. Now the take ends there, the done line names the step and how many after it did not run, `--json` carries `stopped: { step, id, reason, cause: "skip", notRun }` beside `strictFailed: true`, the footage up to that step is kept, and the exit is still 2.

Without `--strict` nothing changes: a skip is a skip and the take goes on. `--dry-run` always runs every step, so one rehearsal lists every miss. A click on a disabled control, a peer's miss and an `await` that went on are reported at the end, as before.

The recorder takes `stopOnSkip`, and a stopped take says why in `stopped.cause` (`await`, `hang` or `skip`).
