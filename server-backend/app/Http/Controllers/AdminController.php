<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Program;
use App\Models\User;
use App\Models\UserAccessScope;
use App\Models\RoomAssignment;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    /**
     * Enhanced Audit Logs with Search, Action Filtering & Activity Summary KPIs.
     */
    public function auditLogs(Request $request)
    {
        $user = auth('api')->user();
        $baseQuery = ProctorAccess::auditLogsFor($user);
        $query = (clone $baseQuery)->with('user')->latest();

        // Action category filter
        if ($request->filled('action')) {
            $action = $request->action;
            if ($action === 'submissions') {
                $query->where('action', 'like', '%submission%');
            } elseif ($action === 'evaluations') {
                $query->whereIn('action', ['faculty_review', 'confirm_score', 'proctor_validation', 'proctor_review_update', 'run_ai_assessment', 'run_checks']);
            } elseif ($action === 'exports') {
                $query->whereIn('action', ['export_pdf', 'export_exam_roster_pdf', 'export_door_signage_pdf', 'export']);
            } elseif ($action === 'security') {
                $query->whereIn('action', ['login', 'logout', 'reset_password', 'create_user', 'update_user']);
            } else {
                $query->where('action', $action);
            }
        }

        // Search by user name or resource type
        if ($request->filled('q')) {
            $q = $request->q;
            $query->where(function ($sub) use ($q) {
                $sub->where('action', 'like', "%{$q}%")
                    ->orWhere('resource_type', 'like', "%{$q}%")
                    ->orWhere('resource_id', 'like', "%{$q}%")
                    ->orWhereHas('user', function ($u) use ($q) {
                        $u->where('name', 'like', "%{$q}%")
                          ->orWhere('email', 'like', "%{$q}%");
                    });
            });
        }

        $logs = $query->paginate(50);

        // Compute summary KPIs strictly from the caller's authorized scope
        $totalEvents = (clone $baseQuery)->count();
        $submissionEvents = (clone $baseQuery)->where('action', 'like', '%submission%')->count();
        $evalEvents = (clone $baseQuery)->whereIn('action', ['faculty_review', 'confirm_score', 'proctor_validation', 'proctor_review_update'])->count();
        $exportEvents = (clone $baseQuery)->where('action', 'like', '%export%')->count();

        return response()->json([
            'data'    => $logs->items(),
            'current_page' => $logs->currentPage(),
            'total'        => $logs->total(),
            'per_page'     => $logs->perPage(),
            'last_page'    => $logs->lastPage(),
            'kpis'         => [
                'total_events'       => $totalEvents,
                'submission_events'  => $submissionEvents,
                'evaluation_events'  => $evalEvents,
                'export_events'      => $exportEvents,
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
                    $u->student_id = $linked;
                    $u->saveQuietly();
                }
            }
        }
        return response()->json($users);
    }

    public function createUser(Request $request)
    {
        $request->merge(['role' => $request->input('role') === 'faculty' ? 'proctor' : $request->input('role', 'student')]);
        $request->validate([
            'name'          => 'required|string|max:255',
            'email'         => 'required|email|max:255|unique:users,email',
            'student_id'    => 'nullable|string|max:255|unique:users,student_id',
            'password'      => 'required|string|min:8',
            'role'          => 'required|in:student,proctor,edp,admin,dean,program_chair',
            'department_id' => 'nullable|exists:departments,id',
            'program_id'    => 'nullable|exists:programs,id',
            'access_scopes' => 'nullable|array',
        ]);

        $studentId = $request->role === 'student' && $request->filled('student_id')
            ? trim((string) $request->student_id)
            : null;

        $user = User::create([
            'name'          => $request->name,
            'email'         => strtolower(trim($request->email)),
            'student_id'    => $studentId,
            'password'      => Hash::make($request->password),
            'role'          => $request->role ?? 'student',
            'department_id' => $request->department_id,
            'program_id'    => $request->program_id,
        ]);

        if (is_array($request->access_scopes)) {
            foreach ($request->access_scopes as $scope) {
                UserAccessScope::create([
                    'user_id'       => $user->id,
                    'department_id' => $scope['department_id'] ?? $user->department_id,
                    'program_id'    => $scope['program_id'] ?? $user->program_id,
                    'course_id'     => $scope['course_id'] ?? null,
                    'scope_level'   => $scope['scope_level'] ?? ($user->role === 'dean' ? 'department' : 'program'),
                    'granted_by'    => auth('api')->id(),
                ]);
            }
        } elseif (in_array($user->role, ['dean', 'program_chair'], true) && ($user->department_id || $user->program_id)) {
            UserAccessScope::create([
                'user_id'       => $user->id,
                'department_id' => $user->department_id,
                'program_id'    => $user->program_id,
                'scope_level'   => $user->role === 'dean' ? 'department' : 'program',
                'granted_by'    => auth('api')->id(),
            ]);
        }

        if ($user->role === 'student' && !empty($user->student_id)) {
            RoomAssignment::where('student_id', $user->student_id)
                ->whereNull('student_user_id')
                ->update(['student_user_id' => $user->id]);
        }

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
            ],
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json($user->load(['department', 'program', 'accessScopes']), 201);
    }

    public function updateUser(Request $request, $id)
    {
        $user = User::findOrFail($id);
        if ($request->input('role') === 'faculty') $request->merge(['role' => 'proctor']);
        $request->validate([
            'name'          => 'sometimes|required|string|max:255',
            'email'         => 'sometimes|required|email|max:255|unique:users,email,' . $user->id,
            'student_id'    => 'sometimes|nullable|string|max:255|unique:users,student_id,' . $user->id,
            'role'          => 'sometimes|required|in:student,proctor,edp,admin,dean,program_chair',
            'password'      => 'sometimes|required|string|min:8',
            'department_id' => 'nullable|exists:departments,id',
            'program_id'    => 'nullable|exists:programs,id',
            'access_scopes' => 'nullable|array',
        ]);

        $data = $request->only(['name', 'email', 'role', 'department_id', 'program_id']);
        if ($request->has('email')) {
            $data['email'] = strtolower(trim($request->email));
        }

        $targetRole = $request->input('role', $user->role);
        if ($request->has('student_id')) {
            $data['student_id'] = $targetRole === 'student' && $request->filled('student_id')
                ? trim((string) $request->student_id)
                : null;
        } elseif ($targetRole !== 'student') {
            $data['student_id'] = null;
        }

        if ($request->has('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $user->update($data);

        if ($request->has('access_scopes') && is_array($request->access_scopes)) {
            $user->accessScopes()->delete();
            foreach ($request->access_scopes as $scope) {
                UserAccessScope::create([
                    'user_id'       => $user->id,
                    'department_id' => $scope['department_id'] ?? $user->department_id,
                    'program_id'    => $scope['program_id'] ?? $user->program_id,
                    'course_id'     => $scope['course_id'] ?? null,
                    'scope_level'   => $scope['scope_level'] ?? ($user->role === 'dean' ? 'department' : 'program'),
                    'granted_by'    => auth('api')->id(),
                ]);
            }
        }

        if ($user->role === 'student' && !empty($user->student_id)) {
            RoomAssignment::where('student_id', $user->student_id)
                ->whereNull('student_user_id')
                ->update(['student_user_id' => $user->id]);
        }

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'update_user',
            'resource_type' => 'User',
            'resource_id'   => $user->id,
            'new_values'    => $data,
            'ip_address'    => $request->ip(),
            'user_agent'    => $request->userAgent(),
        ]);

        return response()->json($user->load(['department', 'program', 'accessScopes']));
    }

    public function deleteUser($id)
    {
        $user = User::findOrFail($id);
        $userId = $user->id;
        $user->delete();

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'delete_user',
            'resource_type' => 'User',
            'resource_id'   => $userId,
            'ip_address'    => request()->ip(),
            'user_agent'    => request()->userAgent(),
        ]);

        return response()->json(['message' => 'User deleted']);
    }

    /**
     * Downloadable CSV template for bulk importing accounts into User Management.
     */
    public function downloadTemplateCsv()
    {
        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="saras_user_accounts_template.csv"',
        ];

        $columns = ['student_id', 'name', 'email', 'role', 'password'];
        $sampleRows = [
            ['2022-01438', 'Frenzel RG T. Ferrer', 'fferrer@smccnasipit.edu.ph', 'student', 'student123'],
            ['2022-01439', 'Juan Dela Cruz', 'jdelacruz@smccnasipit.edu.ph', 'student', 'student123'],
            ['', 'Prof. Rowena Dela Cruz', 'rdelacruz@smccnasipit.edu.ph', 'proctor', 'faculty123'],
            ['', 'SARAS Administrator', 'admin@smccnasipit.edu.ph', 'admin', 'admin123'],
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
     * Bulk import user accounts via CSV.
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
        if (!in_array($ext, ['csv', 'txt'])) {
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
            $rawRole = strtolower($data['role'] ?? 'student');
            $role = in_array($rawRole, ['proctor', 'faculty'], true) ? 'proctor' : ($rawRole === 'admin' ? 'admin' : 'student');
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

            if ($role === 'student' && empty($studentId)) {
                // If student_id is empty, try to match email prefix if student ID format (e.g. 2022-01438)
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
                }
                if (!empty($password) && strlen($password) >= 6) {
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
                $userData = [
                    'name'     => $name,
                    'email'    => strtolower($email),
                    'role'     => $role,
                    'password' => Hash::make(!empty($password) && strlen($password) >= 6 ? $password : 'student123'),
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

    /**
     * Parse CSV into array of associative arrays (first row = headers)
     */
    private function parseCsv(string $path): array
    {
        $rows   = [];
        $handle = fopen($path, 'r');
        if (!$handle) throw new \Exception("Cannot open file.");

        // Skip UTF-8 BOM if present
        $bom = fread($handle, 3);
        if ($bom !== "\xEF\xBB\xBF") rewind($handle);

        $header = null;
        while (($line = fgetcsv($handle, 0, ',')) !== false) {
            if (count($line) === 1 && trim($line[0]) === '') continue;
            if ($header === null) {
                $header = array_map('trim', $line);
                continue;
            }
            while (count($line) < count($header)) $line[] = '';
            $rows[] = array_combine($header, array_slice($line, 0, count($header)));
        }
        fclose($handle);
        return $rows;
    }
}
