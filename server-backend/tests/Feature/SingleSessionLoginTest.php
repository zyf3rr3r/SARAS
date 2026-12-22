<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;
use Tymon\JWTAuth\JWT;

class SingleSessionLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_login_replaces_previous_token_and_blocks_its_refresh(): void
    {
        $user = $this->user();
        $first = $this->login();
        $second = $this->login();

        $this->requestWithToken($first, 'GET', '/api/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'SESSION_REPLACED');
        $this->requestWithToken($first, 'POST', '/api/auth/refresh')
            ->assertUnauthorized()
            ->assertJsonPath('code', 'SESSION_REPLACED');
        $this->requestWithToken($second, 'GET', '/api/auth/me')
            ->assertOk()
            ->assertJsonPath('id', $user->id);
    }

    public function test_refresh_keeps_the_active_session_and_logout_ends_it(): void
    {
        $this->user();
        $initial = $this->login();

        $refreshed = $this->requestWithToken($initial, 'POST', '/api/auth/refresh')
            ->assertOk()
            ->json('access_token');

        $this->requestWithToken($refreshed, 'GET', '/api/auth/me')->assertOk();
        $this->requestWithToken($refreshed, 'POST', '/api/auth/logout')->assertOk();
        $this->requestWithToken($refreshed, 'GET', '/api/auth/me')->assertUnauthorized();
    }

    public function test_expired_student_login_cannot_submit_and_a_new_login_restores_access(): void
    {
        $user = User::create([
            'name' => 'Practice student',
            'student_id' => '2026-00001',
            'email' => 'student@example.test',
            'password' => 'password123',
            'role' => 'student',
        ]);
        $login = fn () => $this->postJson('/api/auth/login', [
            'identifier' => $user->student_id,
            'password' => 'password123',
        ])->assertOk();
        $first = $login();
        $this->travel($first->json('expires_in') + 60)->seconds();
        $this->requestWithToken($first->json('access_token'), 'POST', '/api/submissions')
            ->assertUnauthorized();
        $this->assertDatabaseCount('submissions', 0);
        $this->assertDatabaseCount('submission_files', 0);
        $this->requestWithToken($login()->json('access_token'), 'GET', '/api/auth/me')
            ->assertOk()->assertJsonPath('id', $user->id);
    }

    private function user(): User
    {
        return User::create([
            'name' => 'Test Proctor',
            'email' => 'proctor@example.com',
            'password' => 'password123',
            'role' => 'proctor',
        ]);
    }

    private function login(): string
    {
        return $this->postJson('/api/auth/login', [
            'identifier' => 'proctor@example.com',
            'password' => 'password123',
        ])->assertOk()->json('access_token');
    }

    private function requestWithToken(string $token, string $method, string $path): \Illuminate\Testing\TestResponse
    {
        app(JWT::class)->unsetToken();
        Auth::forgetGuards();

        return $method === 'GET'
            ? $this->withToken($token)->getJson($path)
            : $this->withToken($token)->postJson($path);
    }
}
