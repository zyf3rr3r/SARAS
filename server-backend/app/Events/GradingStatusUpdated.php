<?php

namespace App\Events;

use App\Models\Submission;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Pushed to the private "submissions.{id}" channel at every grading pipeline
 * stage so the student tracking page updates in real time instead of polling.
 * The frontend listens for the ".grading.status" event (broadcastAs).
 */
class GradingStatusUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Submission $submission) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('submissions.'.$this->submission->id)];
    }

    public function broadcastAs(): string
    {
        return 'grading.status';
    }

    public function broadcastWith(): array
    {
        $submission = $this->submission;

        $checks = $submission->deterministicChecks()
            ->selectRaw("count(*) as total, coalesce(sum(case when status = 'passed' then 1 else 0 end), 0) as passed")
            ->first();

        return [
            'submission_id' => $submission->id,
            'status'        => $submission->status,
            'skill_area'    => $submission->skill_area,
            'checks_total'  => (int) ($checks->total ?? 0),
            'checks_passed' => (int) ($checks->passed ?? 0),
            'has_ai'        => $submission->aiAssessment()->exists(),
            'has_score'     => $submission->finalScore()->exists(),
        ];
    }
}
