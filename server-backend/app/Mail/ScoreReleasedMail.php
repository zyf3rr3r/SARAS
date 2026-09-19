<?php

namespace App\Mail;

use App\Models\Submission;
use App\Models\FinalScore;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ScoreReleasedMail extends Mailable
{
    use Queueable, SerializesModels;

    public Submission $submission;
    public FinalScore $finalScore;
    public string $resultsUrl;

    /**
     * Create a new message instance.
     */
    public function __construct(Submission $submission, FinalScore $finalScore, string $resultsUrl)
    {
        $this->submission = $submission;
        $this->finalScore = $finalScore;
        $this->resultsUrl = $resultsUrl;
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        $skill = strtoupper($this->submission->skill_area);
        return new Envelope(
            subject: "SARAS — Official Revalida Results Released: {$skill} Competency",
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.score-released',
        );
    }

    /**
     * Get the attachments for the message.
     */
    public function attachments(): array
    {
        return [];
    }
}
