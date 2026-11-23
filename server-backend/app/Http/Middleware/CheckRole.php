<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = auth('api')->user();

        if (!$user) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        $normalize = function (string $role): string {
            if ($role === 'faculty') {
                return 'proctor';
            }
            if ($role === 'edp') {
                return 'admin';
            }
            return $role;
        };

        $normalizedUserRole = $normalize((string) $user->role);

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

        if (!in_array($user->role, $flatRoles, true) && !in_array($normalizedUserRole, $normalizedAllowedRoles, true)) {
            return response()->json(['error' => 'Forbidden: insufficient role'], 403);
        }

        return $next($request);
    }
}
