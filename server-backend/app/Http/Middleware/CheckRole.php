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

        $normalize = fn (string $role) => $role === 'faculty' ? 'proctor' : $role;
        $normalizedUserRole = $normalize($user->role);

        $flatRoles = [];
        foreach ($roles as $roleItem) {
            foreach (explode(',', $roleItem) as $piece) {
                $clean = trim($piece);
                if ($clean !== '') {
                    $flatRoles[] = $clean;
                }
            }
        }

        $normalizedAllowedRoles = array_map($normalize, $flatRoles);

        if (!in_array($user->role, $flatRoles) && !in_array($normalizedUserRole, $normalizedAllowedRoles)) {
            return response()->json(['error' => 'Forbidden: insufficient role'], 403);
        }

        return $next($request);
    }
}
