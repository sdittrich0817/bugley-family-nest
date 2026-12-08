# Research execution
- Likeness and safety runners dispatch only through benchmark-check-runner and the fsync journal, under a single-process exclusive store. Historical approvals are closed; E1.5 allows DRY preflight only. Why: neither restart nor cancelled/unknown requests authorize spending.
- Import historical metadata into temporary storage, preserve source hashes and unmatched Gateway requests, and copy completed journals into Files only after the job ends. Why: slow Files writes or interrupted imports cannot lose evidence or imply paid replay.
