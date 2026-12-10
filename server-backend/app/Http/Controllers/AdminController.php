<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\RoomAssignment;
use App\Models\User;
use App\Models\UserAccessScope;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    private const EXPORT_ACTIONS = [
        'export_pdf',
        'export_exam_roster_pdf',
        'export_door_signage_pdf',
        'generate_individual_result_pdf',
        'export',
    ];

    private const EVALUATION_ACTIONS = [
        'faculty_review',
        'confirm_score',
        'proctor_validation',
        'proctor_review_update',
        'release_official_result',
        'rubric_created',
        'rubric_created_from_template',
        'rubric_updated',
        'rubric_criteria_updated',
        'rubric_approved',
        'rubric_deleted',
        'run_ai_assessment',
        'run_checks',
    ];

    private const SECURITY_ACTIONS = [
        'login',
        'failed_login',
        'logout',
        'register',
        'password_reset_requested',
        'reset_password',
        'create_user',
        'update_user',
        'delete_user',
        'bulk_import_users',
        'permission_scope_updated',
        'school_year_access_denied',
        'registration_identity_mismatch',
        'session_blocked_concurrent_attempt',
    ];

    /**
     * Enhanced Audit Logs with Search, Action Filtering & Activity Summary KPIs.
     */
    public function auditLogs(Request $request)
    {
        $user = auth('api')->user();
        $baseQuery = ProctorAccess::auditLogsFor($user);
        $query = (clone $baseQuery)->with('user')->latest();

        if ($request->filled('action')) {
            $action = (string) $request->action;
            if ($action === 'submissions') {
                $query->where('action', 'like', '%submission%');
            } elseif ($action === 'evaluations') {
                $query->whereIn('action', self::EVALUATION_ACTIONS);
            } elseif ($action === 'exports') {
                $query->whereIn('action', self::EXPORT_ACTIONS);
            } elseif ($action === 'security') {
                $query->whereIn('action', self::SECURITY_ACTIONS);
            } else {
                $query->where('action', $action);
            }
        }

        if ($request->filled('q')) {
            $q = (string) $request->q;
            $query->where(function ($sub) use ($q) {
                $sub->where('action', 'like', "%{$q}%")
                    ->orWhere('resource_type', 'like', "%{$q}%")
                    ->orWhere('resource_id', 'like', "%{$q}%")
                    ->orWhere('remark', 'like', "%{$q}%")
                    ->orWhereHas('user', function ($u) use ($q) {
                        $u->where('name', 'like', "%{$q}%")
                          ->orWhere('email', 'like', "%{$q}%");
                    });
            });
        }

        $logs = $query->paginate(50);

        $totalEvents = (clone $baseQuery)->count();
        $submissionEvents = (clone $baseQuery)->where('action', 'like', '%submission%')->count();
        $evalEvents = (clone $baseQuery)->whereIn('action', self::EVALUATION_ACTIONS)->count();
        $exportEvents = (clone $baseQuery)->whereIn('action', self::EXPORT_ACTIONS)->count();

        return response()->json([
            'data'         => $logs->items(),
            'current_page' => $logs->currentPage(),
            'total'        => $logs->total(),
            'per_page'     => $logs->perPage(),
            'last_page'    => $logs->lastPage(),
            'kpis'         => [
                'total_events'      => $totalEvents,
                'submission_events' => $submissionEvents,
                'evaluation_events' => $evalEvents,
                'export_events'     => $exportEvents,
            ],
        ]);
    }

    public function auditLog($id)
    {
        $user = auth('api')->user();
        $log = ProctorAccess::auditLogsFor($user)->with('user')->whereKey($id)->first();
        abort_unless($log !== null, 403, 'You do not have access to this audit record.');

        return response()->json($log);
    }

    public function users()
    {
        $users = User::with(['department', 'program', 'accessScopes.department', 'accessScopes.program', 'accessScopes.course'])
            ->select(['id', 'name', 'email', 'student_id', 'role', 'department_id', 'program_id', 'created_at'])
            ->latest()
            ->get();
        foreach ($users as $u) {
            if ($u->role === 'student' && empty($u->student_id)) {
                $linked = RoomAssignment::where('student_user_id', $u->id)->value('student_id');
                if ($linked) {
                    $u->setAttribute('student_id', $linked);
                }
            }
        }
        return response()->json($users);
    }

    public function createUser(Request $request)
    {
        $request->merge(['role' => $request->input('role') === 'faculty' ? 'proctor' : $request->input('role', 'student')]);
        $request->validate(array_merge([
            'name'          => 'required|string|max:255',
            'email'         => 'required|email|max:255|unique:users,email',
            'student_id'    => 'nullable|string|max:255|unique:users,student_id',
            'password'      => 'required|string|min:8',
            'role'          => 'required|in:student,proctor,edp,admin,dean,program_chair',
            'department_id' => 'nullable|exists:departments,id',
            'program_id'    => 'nullable|exists:programs,id',
            'access_scopes' => 'nullable|array',
        ], $this->accessScopeValidationRules()));

        $studentId = $request->role === 'student' && $request->filled('student_id')
            ? trim((string) $request->student_id)
            : null;

        $user = DB::transaction(function () use ($request, $studentId) {
            $user = User::create([
                'name'          => $request->name,
                'email'         => strtolower(trim((string) $request->email)),
                'student_id'    => $studentId,
                'password'      => Hash::make($request->password),
                'role'          => $request->role ?? 'student',
                'department_id' => $request->department_id,
                'program_id'    => $request->program_id,
            ]);

            if (is_array($request->access_scopes)) {
                $this->persistAccessScopes($user, $request->access_scopes);
            } elseif (in_array($user->role, ['dean', 'program_chair'], true) && ($user->department_id || $user->program_id)) {
                $this->persistAccessScopes($user, [[
                    'department_id' => $user->department_id,
                    'program_id'    => $user->program_id,
                    'scope_role'    => 'oversight',
                ]]);
            }

            if ($user->role === 'student' && !empty($user->student_id)) {
                RoomAssignment::where('student_id', $user->student_id)
                    ->whereNull('student_user_id')
                    ->update(['student_user_id' => $user->id]);
            }

            return $user;
        });

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'create_user',
            'resource_type' => 'User',
            'resource_id'   => $user->id,
            'new_values'    => [
                'name'          => $user->name,
                'email'         => $user->email,
                'student_id'    => $user->student_id,
                'role'          => $user->role,
                'department_id' => $user->department_id,
                'program_id'    => $user->program_id,
                'access_scopes' => $this->summarizeScopes($user),
            ],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json($user->load(['department', 'program', 'accessScopes']), 201);
    }

    public function updateUser(Request $request, $id)
    {
        $actor = auth('api')->user();
        $user = User::with('accessScopes')->findOrFail($id);
        if ($request->input('role') === 'faculty') {
            $request->merge(['role' => 'proctor']);
        }

        // Prevent privilege self-escalation
        if ($actor && (int) $actor->id === (int) $user->id) {
            if (($request->has('role') && $request->input('role') !== $user->role) || $request->has('access_scopes')) {
                abort(403, 'Users cannot modify their own role or grant themselves additional permission scopes.');
            }
        }

        $request->validate(array_merge([
            'name'          => 'sometimes|required|string|max:255',
            'email'         => 'sometimes|required|email|max:255|unique:users,email,' . $user->id,
            'student_id'    => 'sometimes|nullable|string|max:255|unique:users,student_id,' . $user->id,
            'role'          => 'sometimes|required|in:student,proctor,edp,admin,dean,program_chair',
            'password'      => 'sometimes|required|string|min:8',
            'department_id' => 'nullable|exists:departments,id',
            'program_id'    => 'nullable|exists:programs,id',
            'access_scopes' => 'nullable|array',
        ], $this->accessScopeValidationRules()));

        $oldSnapshot = [
            'name'          => $user->name,
            'email'         => $user->email,
            'student_id'    => $user->student_id,
            'role'          => $user->role,
            'department_id' => $user->department_id,
            'program_id'    => $user->program_id,
        ];
        $oldScopes = $this->summarizeScopes($user);

        $data = $request->only(['name', 'email', 'role', 'department_id', 'program_id']);
        if ($request->has('email')) {
            $data['email'] = strtolower(trim((string) $request->email));
        }

        $targetRole = $request->input('role', $user->role);
        if ($request->has('student_id')) {
            $data['student_id'] = $targetRole === 'student' && $request->filled('student_id')
                ? trim((string) $request->student_id)
                : null;
        } elseif ($targetRole !== 'student') {
            $data['student_id'] = null;
        }

        $passwordChanged = false;
        if ($request->has('password')) {
            $data['password'] = Hash::make($request->password);
            $data['active_session_id'] = null;
            $passwordChanged = true;
        }

        $scopesUpdated = false;
        DB::transaction(function () use ($request, $user, $data, &$scopesUpdated) {
            $user->update($data);

            if ($request->has('access_scopes') && is_array($request->access_scopes)) {
                $user->accessScopes()->delete();
                $this->persistAccessScopes($user, $request->access_scopes);
                $scopesUpdated = true;
            }

            if ($user->role === 'student' && !empty($user->student_id)) {
                RoomAssignment::where('student_id', $user->student_id)
                    ->whereNull('student_user_id')
                    ->update(['student_user_id' => $user->id]);
            }
        });

        $user->refresh()->load(['department', 'program', 'accessScopes']);

        $auditNewValues = $data;
        unset($auditNewValues['password'], $auditNewValues['active_session_id']);
        if ($passwordChanged) {
            $auditNewValues['password_changed'] = true;
        }

        AuditLog::create([
            'user_id'       => $actor?->id,
            'action'        => 'update_user',
            'resource_type' => 'User',
            'resource_id'   => $user->id,
            'old_values'    => $oldSnapshot,
            'new_values'    => $auditNewValues,
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        if ($scopesUpdated) {
            AuditLog::create([
                'user_id'       => $actor?->id,
                'action'        => 'permission_scope_updated',
                'resource_type' => 'User',
                'resource_id'   => $user->id,
                'old_values'    => ['access_scopes' => $oldScopes],
                'new_values'    => ['access_scopes' => $this->summarizeScopes($user)],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);
        }

        return response()->json($user);
    }

    public function deleteUser($id)
    {
        $actor = auth('api')->user();
        $user = User::with('accessScopes')->findOrFail($id);

        if ($actor && (int) $actor->id === (int) $user->id) {
            abort(422, 'Administrators cannot delete their own active account.');
        }
        abort_if(
            AuditLog::where('user_id', $user->id)->exists()
                || \App\Models\Submission::where('student_id', $user->id)->exists()
                || \App\Models\FinalScore::where('reviewed_by', $user->id)->orWhere('released_by', $user->id)->exists(),
            409,
            'This account is linked to protected audit or assessment records.'
        );

        $oldSnapshot = [
            'id'            => $user->id,
            'name'          => $user->name,
            'email'         => $user->email,
            'student_id'    => $user->student_id,
            'role'          => $user->role,
            'department_id' => $user->department_id,
            'program_id'    => $user->program_id,
            'access_scopes' => $this->summarizeScopes($user),
        ];

        $userId = $user->id;
        $user->delete();

        AuditLog::create([
            'user_id'       => $actor?->id,
            'action'        => 'delete_user',
            'resource_type' => 'User',
            'resource_id'   => $userId,
            'old_values'    => $oldSnapshot,
            'ip_address'    => request()->ip(),
            'user_agent'    => request()->userAgent(),
        ]);

        return response()->json(['message' => 'User deleted']);
    }

    /**
     * Downloadable CSV template for bulk importing accounts into User Management.
     * Contains synthetic placeholder password instructions instead of weak hardcoded defaults.
     */
    public function downloadTemplateCsv()
    {
        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="saras_user_accounts_template.csv"',
        ];

        $columns = ['student_id', 'name', 'email', 'role', 'password'];
        $sampleRows = [
            ['2022-01438', 'Sample Student Examinee', 'fferrer@smccnasipit.edu.ph', 'student', '<set-initial-password-8+chars>'],
            ['2022-01439', 'Sample Examinee Two', 'jdelacruz@smccnasipit.edu.ph', 'student', '<set-initial-password-8+chars>'],
            ['', 'Sample Proctor Evaluator', 'proctor.sample@smccnasipit.edu.ph', 'proctor', '<set-initial-password-8+chars>'],
            ['', 'Sample Program Chair', 'chair.sample@smccnasipit.edu.ph', 'program_chair', '<set-initial-password-8+chars>'],
            ['', 'Sample EDP Administrator', 'edp.sample@smccnasipit.edu.ph', 'edp', '<set-initial-password-8+chars>'],
        ];

        $callback = function () use ($columns, $sampleRows) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, $columns);
            foreach ($sampleRows as $row) {
                fputcsv($handle, $row);
            }
            fclose($handle);
        };

        return response()->stream($callback, 200, $headers);
    }

    /**
     * Bulk import user accounts via CSV with canonical 4-role preservation.
     */
    public function bulkImportUsers(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'file' => 'required|file|max:10240',
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => 'Upload a valid CSV file.', 'errors' => $validator->errors()], 422);
        }

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, ['csv', 'txt'], true)) {
            return response()->json(['error' => 'File must be a CSV (.csv).'], 422);
        }

        try {
            $rows = $this->parseCsv($file->getRealPath());
        } catch (\Exception $e) {
            Log::error('Bulk user CSV upload parse error: ' . $e->getMessage());
            return response()->json(['error' => 'Could not parse CSV file: ' . $e->getMessage()], 422);
        }

        if (empty($rows)) {
            return response()->json(['error' => 'File is empty or contains no valid rows.'], 422);
        }

        $imported = 0;
        $created = 0;
        $updated = 0;
        $errors = [];

        foreach ($rows as $index => $row) {
            $rowNum = $index + 2;
            $data = [];
            foreach ($row as $k => $v) {
                $key = strtolower(trim(str_replace([' ', '-'], '_', (string) $k)));
                $data[$key] = trim((string) $v);
            }

            $name = $data['name'] ?? $data['fullname'] ?? $data['full_name'] ?? null;
            $email = $data['email'] ?? $data['institutional_email'] ?? null;
            $rawRole = strtolower(trim($data['role'] ?? 'student'));
            $role = match ($rawRole) {
                'student'                      => 'student',
                'proctor', 'faculty'           => 'proctor',
                'admin', 'edp'                 => $rawRole,
                'dean', 'program_chair'        => $rawRole,
                default                        => null,
            };
            $studentId = $data['student_id'] ?? $data['studentid'] ?? $data['student_id_no'] ?? $data['id_no'] ?? null;
            $password = $data['password'] ?? null;

            if (empty($name)) {
                $errors[] = "Row {$rowNum}: Missing name.";
                continue;
            }
            if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Row {$rowNum}: Invalid or missing email ('{$email}').";
                continue;
            }
            if ($role === null) {
                $errors[] = "Row {$rowNum}: Unsupported role ('{$rawRole}').";
                continue;
            }

            if ($role === 'student' && empty($studentId)) {
                if (preg_match('/^(\d{4}-\d{4,6})/i', $email, $matches)) {
                    $studentId = $matches[1];
                }
            }

            $existing = User::whereRaw('LOWER(email) = ?', [strtolower($email)])->first();
            if ($existing) {
                $updateData = [
                    'name' => $name,
                    'role' => $role,
                ];
                if ($role === 'student' && !empty($studentId)) {
                    $updateData['student_id'] = $studentId;
                } elseif ($role !== 'student') {
                    $updateData['student_id'] = null;
                }
                if (!empty($password) && strlen($password) >= 8 && !str_starts_with($password, '<')) {
                    $updateData['password'] = Hash::make($password);
                }
                $existing->update($updateData);

                if ($role === 'student' && !empty($studentId)) {
                    RoomAssignment::where('student_id', $studentId)
                        ->whereNull('student_user_id')
                        ->update(['student_user_id' => $existing->id]);
                }
                $updated++;
                $imported++;
            } else {
                $resolvedPassword = (!empty($password) && strlen($password) >= 8 && !str_starts_with($password, '<'))
                    ? $password
                    : Str::random(24);
                $userData = [
                    'name'     => $name,
                    'email'    => strtolower($email),
                    'role'     => $role,
                    'password' => Hash::make($resolvedPassword),
                ];
                if ($role === 'student' && !empty($studentId)) {
                    $userData['student_id'] = $studentId;
                }
                $newUser = User::create($userData);

                if ($role === 'student' && !empty($studentId)) {
                    RoomAssignment::where('student_id', $studentId)
                        ->whereNull('student_user_id')
                        ->update(['student_user_id' => $newUser->id]);
                }
                $created++;
                $imported++;
            }
        }

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'bulk_import_users',
            'resource_type' => 'User',
            'resource_id'   => null,
            'new_values'    => ['imported' => $imported, 'created' => $created, 'updated' => $updated],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        $response = [
            'message'  => "Import completed: {$imported} accounts processed ({$created} created, {$updated} updated).",
            'imported' => $imported,
            'created'  => $created,
            'updated'  => $updated,
        ];
        if (!empty($errors)) {
            $response['warnings'] = $errors;
        }

        return response()->json($response);
    }

    private function accessScopeValidationRules(): array
    {
        $rules = [
            'access_scopes.*.department_id'     => 'nullable|exists:departments,id',
            'access_scopes.*.program_id'        => 'nullable|exists:programs,id',
            'access_scopes.*.course_id'         => 'nullable|exists:courses,id',
            'access_scopes.*.revalida_cycle_id' => 'nullable|exists:revalida_cycles,id',
            'access_scopes.*.scope_role'        => 'nullable|string|max:64',
        ];
        foreach (ProctorAccess::OVERSIGHT_CAPABILITIES as $capability) {
            $rules["access_scopes.*.{$capability}"] = 'nullable|boolean';
        }
        return $rules;
    }

    private function persistAccessScopes(User $user, array $scopes): void
    {
        $allowPrivilegedFlags = ProctorAccess::isOversightRole($user);

        foreach ($scopes as $scope) {
            if (!is_array($scope)) {
                continue;
            }
            $deptId = $scope['department_id'] ?? $user->department_id;
            $progId = $scope['program_id'] ?? $user->program_id;
            $courseId = $scope['course_id'] ?? null;
            $cycleId = $scope['revalida_cycle_id'] ?? null;

            if ($deptId === null && $progId === null && $courseId === null && $cycleId === null) {
                continue;
            }

            $attributes = [
                'user_id'           => $user->id,
                'department_id'     => $deptId,
                'program_id'        => $progId,
                'course_id'         => $courseId,
                'revalida_cycle_id' => $cycleId,
                'scope_role'        => $scope['scope_role'] ?? 'oversight',
            ];

            foreach (ProctorAccess::OVERSIGHT_CAPABILITIES as $capability) {
                // Least-privilege: all privileged capability flags default to false and apply only to oversight accounts
                $attributes[$capability] = $allowPrivilegedFlags ? (bool) ($scope[$capability] ?? false) : false;
            }

            UserAccessScope::create($attributes);
        }
    }

    private function summarizeScopes(User $user): array
    {
        return $user->accessScopes()->get()->map(function (UserAccessScope $scope) {
            $entry = [
                'department_id'     => $scope->department_id,
                'program_id'        => $scope->program_id,
                'course_id'         => $scope->course_id,
                'revalida_cycle_id' => $scope->revalida_cycle_id,
                'scope_role'        => $scope->scope_role,
            ];
            foreach (ProctorAccess::OVERSIGHT_CAPABILITIES as $capability) {
                $entry[$capability] = (bool) $scope->{$capability};
            }
            return $entry;
        })->all();
    }

    private function parseCsv(string $path): array
    {
        $rows = [];
        $handle = fopen($path, 'r');
        if (!$handle) {
            throw new \Exception('Cannot open file.');
        }

        $bom = fread($handle, 3);
        if ($bom !== "\xEF\xBB\xBF") {
            rewind($handle);
        }

        $header = null;
        while (($line = fgetcsv($handle, 0, ',')) !== false) {
            if (count($line) === 1 && trim($line[0]) === '') {
                continue;
            }
            if ($header === null) {
                $header = array_map('trim', $line);
                continue;
            }
            while (count($line) < count($header)) {
                $line[] = '';
            }
            $rows[] = array_combine($header, array_slice($line, 0, count($header)));
        }
        fclose($handle);
        return $rows;
    }
}
