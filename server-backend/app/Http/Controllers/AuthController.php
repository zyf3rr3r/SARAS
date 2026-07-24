<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

use App\Mail\PasswordResetMail;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6',
            'role' => 'required|string|in:student,faculty,admin'
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 400);
        }

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role' => $request->role ?? 'student'
        ]);

        $token = auth('api')->login($user);

        return $this->respondWithToken($token);
    }

    public function login(Request $request)
    {
        $credentials = $request->only('email', 'password');

        if (! $token = auth('api')->attempt($credentials)) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        return $this->respondWithToken($token);
    }

    public function me()
    {
        return response()->json(auth('api')->user());
    }

    public function logout()
    {
        auth('api')->logout();

        return response()->json(['message' => 'Successfully logged out']);
    }

    public function refresh()
    {
        return $this->respondWithToken(auth('api')->refresh());
    }

    protected function respondWithToken($token)
    {
        return response()->json([
            'access_token' => $token,
            'token_type' => 'bearer',
            'expires_in' => auth('api')->factory()->getTTL() * 60,
            'user' => auth('api')->user()
        ]);
    }

    /**
     * Step 1 of student registration: look up room assignment by student ID.
     */
    public function lookupStudent(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'student_id' => 'required|string',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $assignment = \App\Models\RoomAssignment::where('student_id', $request->student_id)->first();
        if (!$assignment) {
            return response()->json(['error' => 'Student ID not found in room assignments. Please contact your administrator.'], 404);
        }

        // Check if already registered
        $existing = User::where('email', $assignment->student_id . '@smccnasipit.edu.ph')->first()
                 ?? User::where('name', $assignment->student_name)->first();
        if ($existing) {
            return response()->json(['error' => 'This student is already registered. Please log in.'], 409);
        }

        return response()->json([
            'student_id'   => $assignment->student_id,
            'student_name' => $assignment->student_name,
            'section'      => $assignment->section,
            'room'         => $assignment->room?->name,
            'time_slot'    => $assignment->time_slot,
            'instructor'   => $assignment->instructor?->name,
        ]);
    }

    /**
     * Request a password reset token (stored in cache).
     */
    public function forgotPassword(Request $request)
    {
        $validator = Validator::make($request->all(), ['email' => 'required|email']);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $user = User::where('email', $request->email)->first();
        // Always return success to prevent email enumeration
        if ($user) {
            $token = bin2hex(random_bytes(32));
            \Illuminate\Support\Facades\Cache::put('pwd_reset_' . $token, $user->id, now()->addHour());

            // Build the reset URL pointing at the frontend reset-password page
            $frontendUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:3000')), '/');
            $resetUrl = "{$frontendUrl}/reset-password?token={$token}";

            // Send the email (uses MAIL_MAILER from .env — 'log' in dev, smtp in prod)
            try {
                Mail::to($user->email)->send(new PasswordResetMail($resetUrl, $user->name));
            } catch (\Throwable $e) {
                // Never expose mail errors to the client — log and continue
                Log::error("Password reset mail failed for {$user->email}: " . $e->getMessage());
            }

            // Always log the token as a fallback for local dev without SMTP
            Log::info("Password reset token for {$user->email}: {$token} | URL: {$resetUrl}");
        }

        return response()->json(['message' => 'If that email exists, a reset link has been sent.']);
    }

    /**
     * Reset password using token from forgotPassword.
     */
    public function resetPassword(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'token'    => 'required|string',
            'password' => 'required|string|min:6|confirmed',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $userId = \Illuminate\Support\Facades\Cache::get('pwd_reset_' . $request->token);
        if (!$userId) return response()->json(['error' => 'Invalid or expired reset token.'], 400);

        $user = User::findOrFail($userId);
        $user->update(['password' => Hash::make($request->password)]);
        \Illuminate\Support\Facades\Cache::forget('pwd_reset_' . $request->token);

        return response()->json(['message' => 'Password reset successfully. You may now log in.']);
    }

}
