# SARAS grading and recovery rehearsals

Use the [isolated demo prerequisites](ISOLATED_DEMO.md). All commands below run from the repository root. The synthetic runs use the ordinary practice fixtures. They never need a faculty validation ZIP, a returned mark or a live account.

## Check feedback

Run `npm run demo:feedback`. Allow time for 24 local model calls. The command checks the installed Qwen3 8B digest and Q4_K_M quantization, starts a loopback server with cloud features disabled and creates separate temporary application and grading databases. It uses the upload API and runs the deterministic checks before requesting three feedback responses on each of eight files. The practice rubric assigns the model zero points.

The command prints a run ID. Open the matching directory in `.tmp_verify/feedback` privately. It contains raw attempts, a summary of text variation and timing, and a review template. Keep the original attempts unchanged. To regenerate the summary and blank template, run `node tests/demo/feedback-report.mjs <run-id>` with the 16-character ID. Save review notes separately.

Read all three explanations against the submitted file and the rubric. Check for inaccurate deductions, missing advice, hidden test details, identifiers, unsupported claims and recommendations that conflict across attempts. Record the relevant criterion, supporting evidence, severity, owner and retest. A schema pass or an identical sentence does not establish teaching quality.

The practice SQL and Python files contain comments about deliberate mistakes. Use a separate unseen set for a wider evaluation. Keep independent scorers blind to model feedback until they have settled the faculty reference.

## Check production configuration without starting it

Run `npm run check:readiness`. It renders Compose with disposable credentials and an empty environment file. It checks each required secret separately, database and Judge0 network membership, the model identity settings, disabled expanded authority and the frontend and server builds. It starts no Compose services and performs no migration. See the [seven required settings](RUN_SARAS.md#configure-a-new-project).

The application still refuses synthetic execution in staging and production. Keep those guards in place. A separate authorized staging exercise must establish the following evidence before activation.

1. Have the infrastructure owner review the privileged Judge0 API and worker hosts, cgroup settings and firewall rules. Confirm the private queue and database are separate from application data. Test known Python, Java and C programs, unsupported files, timeout handling and unavailable services.
2. Verify SQL evaluation uses a separate MySQL host and per-submission resources. Check that a failed job leaves no evaluation accounts or schemas, that an outage produces a review hold and that the operational database remains unchanged.
3. Check the installed local model identity on the target hardware. Verify the recorded prompt and response provenance, resource use and handling of unavailable or incorrect models. Keep official score decisions with authorized faculty.
4. Confirm upload limits, queue retries, audit protection, TLS, secret rotation, mail delivery, account activation, WebSocket permission changes and recovery using a separate staging environment. Do not reuse production data or secrets for a rehearsal.

## Rehearse recovery

Run `pwsh -NoProfile -File tests/backup.ps1` for a file-only test. It checks the archive and rejection paths with temporary files. It needs no database or Docker process.

Run `npm run demo:recovery` with local Docker Desktop, PHP, the practice runner images and PowerShell 7.2 or newer. The rehearsal uses eight synthetic uploads and the 36 recorded criterion scores. It starts a third MySQL container with a new empty database. The restore code accepts only the container IDs created in this run. Keep enough memory available for the three MySQL processes.

The rehearsal keeps the queue paused and finishes grading before it takes a consistent SQL dump. It archives that dump with the private files, rejects a wrong archive digest and an existing destination, then extracts to a new directory. It compares the extracted SQL byte for byte before import. It checks every restored file against its upload hash, compares column metadata and compares the full logical dump. MySQL can spell an inherited character set explicitly when re-creating a column. The comparison accounts for that spelling only on matching UTF-8 column definitions.

The temporary dump, archive, restored tree and containers disappear when the run exits. The test covers a controlled snapshot. It does not measure a recovery objective for a full institution or establish that an off-site copy is available.

### Archive tool

The [PowerShell tool](../../scripts/ops/backup-saras.ps1) requires a completed SQL dump or a consistent SQLite snapshot, the matching private storage root and a separate output directory. It never selects a running Compose service.

For `-SubmissionRoot`, pass the isolated copy of Laravel's `storage/app/private`. The tool collects files only under its `submissions` directory and skips `.gitignore` placeholders. If the directory is missing or contains no uploads, the backup stops.

```powershell
$receipt = & ./scripts/ops/backup-saras.ps1 -DatabaseDump $snapshot -SubmissionRoot $privateCopy -OutputDir $backupFolder | ConvertFrom-Json
& ./scripts/ops/backup-saras.ps1 -RestoreArchive $receipt.Archive -ExpectedSHA256 $receipt.SHA256 -Destination $newFolder
```

The second command verifies and extracts files only. It never imports SQL into a service. Keep the digest in a separate trusted record. The ZIP is unencrypted. Use restricted, encrypted storage and an approved retention policy. Treat any partial archive as a failed backup. A hash cannot establish who created the file.

### Recovery decision

For a future authorized staging drill, record the snapshot time, last accepted upload, service interruption and time to resume. Stop writes and workers before creating the paired snapshot. Preserve the original installation. Restore to an empty replacement, verify database grants and audit protections, match every submitted file and score, and check access to unreleased records. Reconcile queued work before restarting consumers. Test one complete review and result release in the replacement. If any checks fail, keep writes paused and the replacement offline. Preserve the prior installation and investigate before switching traffic. Obtain a separate decision on permitted data loss, downtime and rollback ownership.
