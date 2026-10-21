<?php

namespace Tests;

use App\Models\User;
use Illuminate\Contracts\Auth\Authenticatable as UserContract;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Tymon\JWTAuth\JWT;

abstract class TestCase extends BaseTestCase
{
    public function actingAs(UserContract $user, $guard = null)
    {
        if ($guard === 'api' && $user instanceof User) {
            if (! $user->active_session_id) {
                $user->active_session_id = Str::random(64);
                $user->save();
            }

            app(JWT::class)->unsetToken();
            Auth::forgetGuards();

            $token = auth('api')->login($user);
            $this->withToken($token);
        }

        return parent::actingAs($user, $guard);
    }
}
