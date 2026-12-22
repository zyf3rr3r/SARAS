<?php

namespace Tests\Feature;

use App\Mail\PasswordResetMail;
use App\Mail\ScoreReleasedMail;
use App\Models\FinalScore;
use App\Models\Submission;
use App\Models\User;
use Tests\TestCase;

class BrandedMailTest extends TestCase
{
    public function test_account_and_results_emails_embed_the_navy_header_artwork(): void
    {
        $submission = new Submission(['skill_area' => 'database']);
        $submission->setRelation('student', new User(['name' => 'Sample Student']));
        $score = new FinalScore(['final_score' => 16, 'max_points' => 20]);

        $reset = (new PasswordResetMail('https://example.test/reset', 'Sample Student'))->render();
        $results = (new ScoreReleasedMail($submission, $score, 'https://example.test/results'))->render();

        foreach ([$reset, $results] as $html) {
            $this->assertStringContainsString('alt="SARAS"', $html);
            $this->assertStringContainsString('Saint Michael College of Caraga', $html);
            $this->assertStringContainsString('Sample Student', $html);
            $this->assertSame(1, preg_match('/src="data:image\/png;base64,([^"]+)"/', $html, $image));
            $this->assertSame(
                file_get_contents(resource_path('images/code-and-cap/saras-full-dark.png')),
                base64_decode($image[1], true)
            );
        }

        $this->assertStringContainsString('href="https://example.test/reset"', $reset);
        $this->assertStringContainsString('href="https://example.test/results"', $results);
        $this->assertStringContainsString('16.0 / 20.0', $results);
    }
}
