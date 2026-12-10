<?php

namespace App\Http\Controllers;

use App\Mail\PasswordResetMail;
use App\Models\AuditLog;
use App\Models\RoomAssignment;
use App\Models\User;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'student_id' => 'required|string|max:255',
            'name'       => 'required|string|max:255',
            'email'      => 'required|string|email|max:255|unique:users',
            'password'   => 'required|string|min:8|confirmed',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'error'   => $validator->errors()->first(),
                'message' => $validator->errors()->first(),
                'errors'  => $validator->errors(),
            ], 400);
        }

        $studentId = trim((string) $request->student_id);
        $suppliedName = trim((string) $request->name);

        if (str_contains($suppliedName, '*')) {
            return response()->json([
                'error' => 'Please enter your complete official full name rather than a masked placeholder.',
            ], 422);
        }

        $assignment = RoomAssignment::where('student_id', $studentId)
            ->whereNotNull('exam_id')
            ->whereNotNull('room_id')
            ->first();
        if (!$assignment) {
            return response()->json(['error' => 'No exam and room assignment is available for this student ID.'], 422);
        }

        if (!$this->namesAlign($suppliedName, (string) $assignment->student_name)) {
            AuditLog::create([
                'user_id'       => null,
                'action'        => 'registration_identity_mismatch',
                'resource_type' => 'RoomAssignment',
                'resource_id'   => $assignment->id,
                'exam_id'       => $assignment->exam_id,
                'new_values'    => ['student_id' => $studentId],
                'remark'        => 'Student registration rejected due to roster full-name mismatch.',
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            return response()->json(['error' => 'The full name provided does not match the official roster record for this Student ID.'], 422);
        }

        $user = DB::transaction(function () use ($request, $studentId) {
            if (User::where('student_id', $studentId)->lockForUpdate()->exists()) {
                abort(409, 'This student ID is already registered.');
            }

            $assignments = RoomAssignment::where('student_id', $studentId)->lockForUpdate()->get();
            if ($assignments->isEmpty() || $assignments->contains(fn ($item) => $item->student_user_id !== null)) {
                abort(409, 'This student ID is already linked to an account or has no roster record.');
            }

            $user = User::create([
                'name'       => $assignments->first()->student_name ?: trim((string) $request->name),
                'email'      => strtolower(trim((string) $request->email)),
                'student_id' => $studentId,
                'password'   => Hash::make($request->password),
                'role'       => 'student',
            ]);

            RoomAssignment::where('student_id', $studentId)
                ->update(['student_user_id' => $user->id]);

            return $user;
        });

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => 'register',
            'resource_type' => 'User',
            'resource_id'   => $user->id,
            'new_values'    => ['student_id' => $studentId, 'role' => 'student'],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        $token = $this->startSession($user);

        return $this->respondWithToken($token, $user);
    }

    public function login(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'identifier' => 'required|string|max:255',
            'password'   => 'required|string',
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        $identifier = trim((string) $request->identifier);
        $user = null;

        if (str_contains($identifier, '@')) {
            $user = User::whereRaw('LOWER(email) = ?', [strtolower($identifier)])->first();

            // Institutional staff (Proctor/Faculty, EDP/Admin, Dean/Program Chair) authenticate by institutional email
            if (!$user || !ProctorAccess::isStaff($user)) {
                $this->recordFailedLogin($request, $user, $identifier);
                return response()->json(['error' => 'Invalid credentials'], 401);
            }
        } else {
            $user = User::where('student_id', $identifier)
                ->where('role', 'student')
                ->first();

            if (!$user) {
                $assignment = RoomAssignment::with('studentUser')
                    ->where('student_id', $identifier)
                    ->whereNotNull('student_user_id')
                    ->first();
                $user = $assignment?->studentUser;
            }

            if (!$user || !ProctorAccess::isStudent($user)) {
                $this->recordFailedLogin($request, $user, $identifier);
                return response()->json(['error' => 'Invalid credentials'], 401);
            }
        }

        if (!Hash::check($request->password, $user->password)) {
            $this->recordFailedLogin($request, $user, $identifier);
            return response()->json(['error' => 'Invalid credentials'], 401);
        }

        $token = $this->startSession($user, $request->password);
        if (!$token) {
            $this->recordFailedLogin($request, $user, $identifier);
            return response()->json(['error' => 'Invalid credentials'], 401);
        }

        AuditLog::create([
            'user_id'       => $user->id,
            'action'        => 'login',
            'resource_type' => 'User',
            'resource_id'   => $user->id,
            'new_values'    => ['canonical_role' => ProctorAccess::canonicalRole($user)],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return $this->respondWithToken($token, $user);
    }

    public function me()
    {
        $user = auth('api')->user();
        return response()->json($this->serializeUserProfile($user));
    }

    public function logout(Request $request)
    {
        $user = auth('api')->user();
        $userId = $user?->id;

        if ($userId) {
            User::whereKey($userId)
                ->where('active_session_id', auth('api')->payload()->get('sid'))
                ->update(['active_session_id' => null]);

            AuditLog::create([
                'user_id'       => $userId,
                'action'        => 'logout',
                'resource_type' => 'User',
                'resource_id'   => $userId,
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);
        }

        auth('api')->logout();

        return response()->json(['message' => 'Successfully logged out']);
    }

    public function refresh()
    {
        $token = auth('api')->refresh();
        return $this->respondWithToken($token, auth('api')->user());
    }

    private function startSession(User $user, ?string $password = null): ?string
    {
        $user = DB::transaction(function () use ($user, $password) {
            $locked = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            if ($password !== null && !Hash::check($password, $locked->password)) {
                return null;
            }

            $locked->active_session_id = Str::random(64);
            $locked->save();

            return $locked;
        });

        return $user ? auth('api')->login($user) : null;
    }

    protected function respondWithToken($token, ?User $user = null)
    {
        $resolvedUser = $user ?? auth('api')->user();

        return response()->json([
            'access_token' => $token,
            'token_type'   => 'bearer',
            'expires_in'   => auth('api')->factory()->getTTL() * 60,
            'user'         => $resolvedUser ? $this->serializeUserProfile($resolvedUser) : null,
        ]);
    }

    private function serializeUserProfile(User $user): array
    {
        $user->loadMissing(['department', 'program', 'accessScopes.department', 'accessScopes.program', 'accessScopes.course']);
        $payload = $user->toArray();
        $payload['canonical_role'] = ProctorAccess::canonicalRole($user);
        $payload['capabilities'] = ProctorAccess::effectiveCapabilities($user);

        return $payload;
    }

    private function recordFailedLogin(Request $request, ?User $user, string $identifier): void
    {
        AuditLog::create([
            'user_id'       => $user?->id,
            'action'        => 'failed_login',
            'resource_type' => 'User',
            'resource_id'   => $user?->id,
            'new_values'    => ['identifier_type' => str_contains($identifier, '@') ? 'email' : 'student_id'],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);
    }

    /**
     * Step 1 of student registration: look up room assignment by student ID.
     * Masks PII unless the caller supplies a matching full_name for identity verification.
     */
    public function lookupStudent(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'student_id' => 'required|string|max:255',
            'full_name'  => 'nullable|string|max:255',
        ]);
        if ($validator->fails()) {
            return response()->json($validator->errors(), 400);
        }

        $studentId = trim((string) $request->student_id);
        $assignment = RoomAssignment::with('room', 'instructor', 'proctor', 'exam')
            ->where('student_id', $studentId)
            ->whereNotNull('exam_id')
            ->whereNotNull('room_id')
            ->orderByDesc('date')
            ->first();
        if (!$assignment) {
            return response()->json(['error' => 'Student ID not found in room assignments. Please contact your administrator.'], 404);
        }

        // Check if already registered
        $existing = User::where('student_id', $assignment->student_id)->first()
            ?? User::whereRaw('LOWER(email) = ?', [strtolower($assignment->student_id . '@smccnasipit.edu.ph')])->first()
            ?? RoomAssignment::where('student_id', $assignment->student_id)
                ->whereNotNull('student_user_id')->first()?->studentUser;
        if ($existing) {
            return response()->json(['error' => 'This student is already registered. Please log in.'], 409);
        }

        $hasFullName = $request->has('full_name') && trim((string) $request->input('full_name', '')) !== '';
        $suppliedName = trim((string) $request->input('full_name', ''));

        if ($hasFullName) {
            if (str_contains($suppliedName, '*') || !$this->namesAlign($suppliedName, (string) $assignment->student_name)) {
                return response()->json([
                    'error' => 'The full name entered does not match the official roster record for this Student ID.',
                ], 422);
            }
        }

        $verified = $hasFullName;

        return response()->json([
            'student_id'        => $assignment->student_id,
            'student_name'      => $verified ? $assignment->student_name : $this->maskStudentName((string) $assignment->student_name),
            'identity_verified' => $verified,
            'exam_id'           => $assignment->exam_id,
            'exam_name'         => $assignment->exam?->name,
            'section'           => $assignment->section,
            'room'              => $assignment->room?->name,
            'time_slot'         => $assignment->time_slot,
            'instructor'        => $verified ? ($assignment->proctor?->name ?? $assignment->instructor?->name) : null,
        ]);
    }

    private function namesAlign(string $supplied, string $roster): bool
    {
        $normA = $this->normalizeName($supplied);
        $normB = $this->normalizeName($roster);

        // Reject empty, whitespace-only, or punctuation-only names
        if ($normA === '' || $normB === '' || strlen(str_replace(' ', '', $normA)) < 2) {
            return false;
        }
        if ($normA === $normB) {
            return true;
        }

        $tokensA = array_values(array_filter(explode(' ', $normA), fn ($t) => strlen($t) > 1));
        $tokensB = array_values(array_filter(explode(' ', $normB), fn ($t) => strlen($t) > 1));
        if (count($tokensA) < 2 || count($tokensB) < 2) {
            return false;
        }

        // Match first token and last token (allowing omitted middle initials)
        return $tokensA[0] === $tokensB[0] && end($tokensA) === end($tokensB);
    }

    private function normalizeName(string $name): string
    {
        $clean = preg_replace('/[^a-z0-9\s]/i', ' ', strtolower($name)) ?? '';
        return trim(preg_replace('/\s+/', ' ', $clean) ?? '');
    }

    private function maskStudentName(string $name): string
    {
        $parts = array_values(array_filter(preg_split('/\s+/', trim($name)) ?: []));
        return implode(' ', array_map(function (string $part) {
            if (mb_strlen($part) <= 2) {
                return mb_substr($part, 0, 1) . '*';
            }
            return mb_substr($part, 0, 1) . str_repeat('*', min(4, mb_strlen($part) - 1));
        }, $parts));
    }

    private function resetTokenCacheKey(string $plainToken): string
    {
        return 'pwd_reset_sha256_' . hash('sha256', $plainToken);
    }

    /**
     * Request a password reset token (stored in cache as a SHA-256 hash, never logged in plaintext).
     */
    public function forgotPassword(Request $request)
    {
        $validator = Validator::make($request->all(), ['email' => 'required|email']);
        if ($validator->fails()) {
            return response()->json($validator->errors(), 400);
        }

        $email = strtolower(trim((string) $request->email));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        // Always return the same generic response to prevent email enumeration
        if ($user) {
            $token = bin2hex(random_bytes(32));
            Cache::put($this->resetTokenCacheKey($token), [
                'user_id'    => $user->id,
                'issued_at'  => now()->timestamp,
            ], now()->addHour());

            $frontendUrl = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:3000')), '/');
            $resetUrl = "{$frontendUrl}/reset-password?token={$token}";

            try {
                Mail::to($user->email)->send(new PasswordResetMail($resetUrl, $user->name));
            } catch (\Throwable $e) {
                Log::error('Password reset mail dispatch failed.', [
                    'user_id' => $user->id,
                    'exception' => $e::class,
                ]);
            }

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'password_reset_requested',
                'resource_type' => 'User',
                'resource_id'   => $user->id,
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);
        }

        return response()->json(['message' => 'If that email exists, a reset link has been sent.']);
    }

    /**
     * Reset password using a single-use, time-limited, SHA-256 hashed reset token.
     */
    public function resetPassword(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'token'    => 'required|string|size:64',
            'password' => 'required|string|min:8|confirmed',
        ]);
        if ($validator->fails()) {
            return response()->json([
                'error'   => $validator->errors()->first(),
                'message' => $validator->errors()->first(),
                'errors'  => $validator->errors(),
            ], 400);
        }

        $cacheKey = $this->resetTokenCacheKey((string) $request->token);
        try {
            $record = Cache::lock($cacheKey . ':consume', 30)->block(3, function () use ($cacheKey) {
                $record = Cache::get($cacheKey);

                return $record && Cache::forget($cacheKey) ? $record : null;
            });
        } catch (\Illuminate\Contracts\Cache\LockTimeoutException) {
            return response()->json(['error' => 'A password reset is already in progress.'], 409);
        }
        $userId = is_array($record) ? ($record['user_id'] ?? null) : null;

        if (!$userId) {
            return response()->json(['error' => 'Invalid or expired reset token.'], 400);
        }

        $user = User::find($userId);
        if (!$user) {
            return response()->json(['error' => 'Invalid or expired reset token.'], 400);
        }

        DB::transaction(function () use ($user, $request) {
            $user->password = Hash::make($request->password);
            $user->active_session_id = null;
            $user->save();

            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'reset_password',
                'resource_type' => 'User',
                'resource_id'   => $user->id,
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);
        });

        return response()->json(['message' => 'Password reset successfully. You may now log in.']);
    }
}
