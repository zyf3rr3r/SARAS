<?php

namespace App\Console\Commands;

use App\Models\AuditLog;
use App\Models\SubmissionFile;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class ReconcileOrphanSubmissionFilesCommand extends Command
{
    protected $signature = 'saras:reconcile-orphan-files
        {--delete : Delete qualifying orphaned files (defaults to dry-run)}
        {--min-age-minutes=60 : Minimum file age in minutes before an unreferenced file is eligible for deletion}';

    protected $description = 'Identify and optionally remove crash-created unreferenced files under submissions/ while preserving all referenced files';

    public function handle(): int
    {
        $disk = Storage::disk('local');
        $delete = (bool) $this->option('delete');
        $minAgeMinutes = max(0, (int) $this->option('min-age-minutes'));
        $cutoffTimestamp = now()->subMinutes($minAgeMinutes)->timestamp;

        $normalize = static fn (string $path): string => ltrim(str_replace('\\', '/', trim($path)), '/');

        $referenced = [];
        foreach (SubmissionFile::whereNotNull('file_path')->pluck('file_path') as $path) {
            $norm = $normalize((string) $path);
            if ($norm !== '') {
                $referenced[$norm] = true;
            }
        }

        $allFiles = $disk->allFiles('submissions');
        $referencedFound = 0;
        $eligibleOrphans = [];
        $skippedRecent = 0;

        foreach ($allFiles as $file) {
            $norm = $normalize((string) $file);
            if (isset($referenced[$norm])) {
                $referencedFound++;
                continue;
            }

            $modifiedAt = $disk->lastModified($file);
            if ($minAgeMinutes > 0 && $modifiedAt > $cutoffTimestamp) {
                $skippedRecent++;
                continue;
            }

            $eligibleOrphans[] = $file;
        }

        $deletedCount = 0;
        if ($delete && !empty($eligibleOrphans)) {
            foreach ($eligibleOrphans as $orphan) {
                if ($disk->delete($orphan)) {
                    $deletedCount++;
                }
            }

            AuditLog::create([
                'user_id'       => null,
                'action'        => 'reconcile_orphan_files',
                'resource_type' => 'Storage',
                'resource_id'   => 0,
                'new_values'    => [
                    'deleted_count'        => $deletedCount,
                    'skipped_recent_count' => $skippedRecent,
                    'referenced_count'     => $referencedFound,
                    'min_age_minutes'      => $minAgeMinutes,
                ],
            ]);
        }

        $mode = $delete ? 'delete' : 'dry-run';
        $this->info(sprintf(
            'Orphan file reconciliation (%s): scanned=%d referenced=%d eligible=%d skipped_recent=%d deleted=%d',
            $mode,
            count($allFiles),
            $referencedFound,
            count($eligibleOrphans),
            $skippedRecent,
            $deletedCount
        ));

        return self::SUCCESS;
    }
}
