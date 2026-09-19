<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = auth('api')->user();

        if (!$user) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        // Allow both 'proctor' and 'faculty' as synonymous evaluation roles
        $normalizedUserRole = ($user->role === 'faculty') ? 'proctor' : $user->role;
        $normalizedAllowedRoles = array_map(fn($r) => ($r === 'faculty') ? 'proctor' : $r, $roles);

        if (!in_array($user->role, $roles) && !in_array($normalizedUserRole, $normalizedAllowedRoles)) {
            return response()->json(['error' => 'Forbidden: insufficient role'], 403);
        }

        return $next($request);
    }
}
