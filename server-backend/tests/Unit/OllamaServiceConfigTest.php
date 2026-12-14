<?php

namespace Tests\Unit;

use App\Services\OllamaService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class OllamaServiceConfigTest extends TestCase
{
    public function test_mocked_evaluation_rejects_an_unstubbed_runtime(): void
    {
        config([
            'saras.allow_synthetic_ai_inference' => true,
            'services.ollama.url' => 'http://127.0.0.1:1',
        ]);
        Http::fake(['https://fixture.invalid/*' => Http::response()]);

        $result = (new OllamaService())->generate('qwen3:8b', 'Synthetic evidence.');

        $this->assertSame('unavailable', $result['status']);
        Http::assertNothingSent();
    }

    public function test_default_generation_payload_matches_manuscript_qwen3_8b_configuration(): void
    {
        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => '{"justification":"Verified.","feedback":"Good work."}',
                'total_duration' => 1500000000,
            ], 200),
        ]);

        $service = new OllamaService();
        $this->assertSame('qwen3:8b', $service->selectModel());

        $result = $service->generate($service->selectModel(), 'Evaluate evidence.', true);
        $this->assertTrue($result['success']);
        $this->assertSame('qwen3:8b', $result['model']);

        Http::assertSent(function ($request) {
            $body = $request->data();
            return $body['model'] === 'qwen3:8b'
                && $body['stream'] === false
                && $body['think'] === false
                && $body['format'] === 'json'
                && (int) $body['options']['num_ctx'] === 8192
                && (float) $body['options']['temperature'] === 0.0
                && abs((float) $body['options']['top_p'] - 0.90) < 0.0001
                && (int) $body['options']['top_k'] === 20
                && (int) $body['options']['seed'] === 42
                && (int) $body['options']['num_predict'] === 2048;
        });
    }

    public function test_environment_overrides_for_development_hardware_are_respected(): void
    {
        config([
            'services.ollama.model' => 'qwen3.5:4b',
            'services.ollama.num_ctx' => 4096,
            'services.ollama.num_predict' => 1024,
        ]);

        config(['saras.allow_synthetic_ai_inference' => true]);
        Http::fake([
            '*/api/generate' => Http::response([
                'response' => '{"justification":"Dev override ok.","feedback":"OK."}',
            ], 200),
        ]);

        $service = new OllamaService();
        $this->assertSame('qwen3.5:4b', $service->selectModel());
        $service->generate($service->selectModel(), 'Dev prompt', true);

        Http::assertSent(function ($request) {
            $body = $request->data();
            return $body['model'] === 'qwen3.5:4b'
                && (int) $body['options']['num_ctx'] === 4096
                && (int) $body['options']['num_predict'] === 1024;
        });
    }
}
