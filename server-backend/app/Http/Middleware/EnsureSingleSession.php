<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSingleSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = auth('api')->user();
        $token = $request->bearerToken();
        if (! $token) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        auth('api')->setToken($token);
        $payload = auth('api')->payload();
        $sessionId = $payload->get('sid');

        if (! $user?->active_session_id || (string) $payload->get('sub') !== (string) $user->id
            || ! is_string($sessionId)
            || ! hash_equals($user->active_session_id, $sessionId)) {
            return response()->json([
                'code' => 'SESSION_REPLACED',
                'message' => 'Your session ended because this account signed in elsewhere. Sign in again to continue.',
            ], 401);
        }

        return $next($request);
    }
}
