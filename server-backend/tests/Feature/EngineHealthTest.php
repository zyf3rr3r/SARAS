<?php

namespace Tests\Feature;

use App\Services\EngineHealthService;
use App\Services\FileParserService;
use App\Services\OllamaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Queue\Events\Looping;
use Tests\TestCase;

class EngineHealthTest extends TestCase
{
    use RefreshDatabase;

    public function test_checks_the_configured_queue_and_expires_worker_heartbeats(): void
    {
        config(['queue.default' => 'database', 'queue.connections.database.queue' => 'grades',
            'saras.allow_synthetic_sandbox_execution' => false, 'saras.allow_synthetic_ai_inference' => false]);
        $this->mock(FileParserService::class)->shouldReceive('parserAvailable')->andReturn(true);
        $health = app(EngineHealthService::class);
        event(new Looping('database', 'other'));
        event(new Looping('redis', 'grades'));
        $this->assertSame('offline', $health->snapshot()['engines']['worker']);
        event(new Looping('database', 'default,grades'));
        $snapshot = $health->snapshot();
        $this->assertSame('ready', $snapshot['status']);
        $this->assertSame('disabled', $snapshot['engines']['ollama_ai']);
        $this->assertSame('disabled', $snapshot['engines']['programming_sandbox']);
        $this->assertSame(0, $snapshot['grading']['failed']);
        $this->travel(60)->seconds();
        $this->assertSame('delayed', $health->snapshot()['engines']['worker']);
        $this->travel(330)->seconds();
        $this->assertSame('offline', $health->snapshot()['engines']['worker']);
        $this->assertSame('degraded', $health->snapshot()['status']);
    }

    public function test_parser_failure_and_unverified_model_prevent_ready_status(): void
    {
        config(['queue.default' => 'sync', 'saras.allow_synthetic_ai_inference' => true,
            'saras.allow_synthetic_sandbox_execution' => false]);
        $parsers = $this->mock(FileParserService::class);
        $parsers->shouldReceive('parserAvailable')->with('docx')->andReturn(true);
        $parsers->shouldReceive('parserAvailable')->with('xlsx')->andThrow(new \RuntimeException('private path'));
        $this->mock(OllamaService::class)->shouldReceive('verifyModelIdentity')->andReturn(['verified' => false]);
        $snapshot = app(EngineHealthService::class)->snapshot();
        $this->assertSame('inline', $snapshot['engines']['worker']);
        $this->assertSame('online', $snapshot['engines']['docx_parser']);
        $this->assertSame('offline', $snapshot['engines']['docx_xlsx_parser']);
        $this->assertSame('offline', $snapshot['engines']['ollama_ai']);
        $this->assertSame('degraded', $snapshot['status']);
        $this->assertStringNotContainsString('private path', json_encode($snapshot));
    }
}
