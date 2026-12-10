<?php

namespace Tests\Unit;

use App\Services\SubmissionUploadValidatorService;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class SubmissionUploadValidatorWebTest extends TestCase
{
    public function test_accepts_multiple_web_source_files_and_returns_one_hash_per_file(): void
    {
        config(['saras.enable_web_dev' => true]);
        $files = [
            UploadedFile::fake()->createWithContent('index.html', '<main><form><input></form></main>'),
            UploadedFile::fake()->createWithContent('style.css', '@media (max-width: 600px) { main { width: 100%; } }'),
            UploadedFile::fake()->createWithContent('app.js', 'document.addEventListener("click", function () {});'),
        ];

        $result = (new SubmissionUploadValidatorService())->validateSubmissionUpload('web_development', $files);

        $this->assertTrue($result['valid']);
        $this->assertCount(3, $result['hashes']);
        $this->assertSame(hash('sha256', '<main><form><input></form></main>'), $result['hashes'][0]);
    }

    public function test_rejects_archives_and_duplicate_project_names(): void
    {
        config(['saras.enable_web_dev' => true]);
        $service = new SubmissionUploadValidatorService();
        $archive = UploadedFile::fake()->createWithContent('project.zip', "PK\x03\x04");
        $this->assertFalse($service->validateSubmissionUpload('web_development', [$archive])['valid']);

        $files = [
            UploadedFile::fake()->createWithContent('index.html', '<main>First</main>'),
            UploadedFile::fake()->createWithContent('INDEX.HTML', '<main>Second</main>'),
        ];
        $this->assertFalse($service->validateSubmissionUpload('web_development', $files)['valid']);
    }
}
