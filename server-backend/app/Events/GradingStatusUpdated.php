<?php

namespace App\Events;

use App\Models\Submission;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Pushed to the private "submissions.{id}" channel at grading pipeline stage transitions.
 * Strictly omits unreleased scores, checker pass/fail counts, and AI payloads so
 * student subscribers never receive confidential evaluation evidence before release.
 */
class GradingStatusUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Submission $submission) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('submissions.' . $this->submission->id)];
    }

    public function broadcastAs(): string
    {
        return 'grading.status';
    }

    public function broadcastWith(): array
    {
        $submission = $this->submission->fresh(['finalScore']) ?? $this->submission;

        return [
            'submission_id' => $submission->id,
            'status'        => $submission->status,
            'skill_area'    => $submission->skill_area,
            'is_released'   => (bool) ($submission->finalScore?->is_released ?? false),
            'updated_at'    => $submission->updated_at?->toIso8601String(),
        ];
    }
}
