<?php
namespace App\Http\Controllers;

use App\Models\Room;
use App\Models\Instructor;
use App\Models\RoomAssignment;
use App\Models\Exam;
use App\Models\User;
use App\Models\AuditLog;
use App\Support\ProctorAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class RoomAssignmentController extends Controller
{
    public function index()
    {
        return response()->json(RoomAssignment::with('room', 'instructor', 'exam', 'studentUser', 'proctor')->latest()->get());
    }

    public function proctors()
    {
        return response()->json(User::query()->whereIn('role', ['proctor', 'faculty'])->orderBy('name')->get(['id', 'name', 'email', 'role']));
    }

    public function proctorRosters(Request $request)
    {
        $request->validate([
            'exam_id' => 'required|integer|exists:exams,id',
            'room_id' => 'required|integer|exists:rooms,id',
        ]);

        $assignments = RoomAssignment::with('room', 'instructor', 'exam', 'studentUser', 'proctor')
            ->where('exam_id', $request->integer('exam_id'))
            ->where('room_id', $request->integer('room_id'))
            ->orderBy('student_name')
            ->get();

        return response()->json($assignments);
    }

    public function bulkAssignProctor(Request $request)
    {
        $data = $request->validate([
            'exam_id' => 'required|integer|exists:exams,id',
            'room_id' => 'required|integer|exists:rooms,id',
            'proctor_user_id' => 'nullable|integer|exists:users,id',
            'assignment_ids' => 'required|array|min:1',
            'assignment_ids.*' => 'required|integer|distinct|exists:room_assignments,id',
        ]);

        if (!empty($data['proctor_user_id']) && !User::whereKey($data['proctor_user_id'])->whereIn('role', ['proctor', 'faculty'])->exists()) {
            return response()->json(['message' => 'Choose an active Proctor Evaluator account. Administrative (EDP) accounts cannot be assigned as Proctors.'], 422);
        }

        $exam = Exam::findOrFail($data['exam_id']);
        $room = Room::findOrFail($data['room_id']);

        $updated = DB::transaction(function () use ($request, $data, $exam, $room) {
            $assignments = RoomAssignment::whereIn('id', $data['assignment_ids'])->lockForUpdate()->get();
            if ($assignments->count() !== count($data['assignment_ids'])) {
                abort(422, 'Some selected student assignments are no longer available. Refresh the roster and try again.');
            }

            if ($assignments->contains(fn ($assignment) => $assignment->exam_id !== null && $assignment->exam_id !== $exam->id)) {
                abort(422, 'A selected student is already assigned to a different exam.');
            }

            if ($assignments->pluck('student_id')->unique()->count() !== $assignments->count()) {
                abort(422, 'Select only one roster row per student for this exam and room.');
            }

            $studentIds = $assignments->pluck('student_id')->unique();
            $conflicts = RoomAssignment::where('exam_id', $exam->id)
                ->where('room_id', $room->id)
                ->whereIn('student_id', $studentIds)
                ->whereNotIn('id', $data['assignment_ids'])
                ->exists();
            if ($conflicts) {
                abort(422, 'This exam and room already has a roster row for one or more selected students.');
            }

            $occupied = RoomAssignment::where('exam_id', $exam->id)
                ->where('room_id', $room->id)
                ->whereNotIn('id', $data['assignment_ids'])
                ->count();
            $attachingToRoom = $data['proctor_user_id'] !== null
                || $assignments->contains(fn ($assignment) => $assignment->exam_id === null);
            if ($attachingToRoom && $occupied + $assignments->count() > $room->capacity) {
                abort(422, 'The selected students exceed this room’s capacity.');
            }

            foreach ($assignments as $assignment) {
                $oldValues = [
                    'exam_id' => $assignment->exam_id,
                    'room_id' => $assignment->room_id,
                    'proctor_user_id' => $assignment->proctor_user_id,
                ];
                $assignment->update([
                    'exam_id' => $exam->id,
                    'room_id' => $room->id,
                    'proctor_user_id' => $data['proctor_user_id'],
                ]);
                AuditLog::create([
                    'user_id' => auth('api')->id(),
                    'action' => $data['proctor_user_id'] ? 'assign_proctor_roster' : 'unassign_proctor_roster',
                    'resource_type' => 'RoomAssignment',
                    'resource_id' => $assignment->id,
                    'old_values' => $oldValues,
                    'new_values' => [
                        'exam_id' => $exam->id,
                        'room_id' => $room->id,
                        'proctor_user_id' => $data['proctor_user_id'],
                    ],
                    'ip_address' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);
            }

            return $assignments->pluck('id');
        });

        return response()->json([
            'message' => $data['proctor_user_id'] ? 'Proctor roster updated.' : 'Students removed from the Proctor roster.',
            'updated' => $updated->count(),
            'assignments' => RoomAssignment::with('room', 'exam', 'studentUser', 'proctor')->whereIn('id', $updated)->orderBy('student_name')->get(),
        ]);
    }

    public function proctorRoster(Request $request)
    {
        $request->validate([
            'exam_id' => 'nullable|integer|exists:exams,id',
            'room_id' => 'nullable|integer|exists:rooms,id',
        ]);

        $user = auth('api')->user();
        $query = RoomAssignment::with('room', 'exam', 'studentUser', 'proctor')
            ->whereNotNull('exam_id')
            ->whereNotNull('room_id');
        if (ProctorAccess::isProctor($user)) {
            $query->where('proctor_user_id', $user->id);
        }
        if ($request->filled('exam_id')) $query->where('exam_id', $request->integer('exam_id'));
        if ($request->filled('room_id')) $query->where('room_id', $request->integer('room_id'));

        return response()->json($query->orderBy('exam_id')->orderBy('room_id')->orderBy('student_name')->get());
    }

    public function show($id)
    {
        return response()->json(RoomAssignment::with('room', 'instructor')->findOrFail($id));
    }

    public function lookup(Request $request, string $studentId)
    {
        $user = auth('api')->user() ?? $request->user();
        abort_unless($user, 401, 'Unauthenticated.');

        if (ProctorAccess::isStudent($user) && $user->student_id !== $studentId) {
            abort(403, 'Students may only view their own room assignment.');
        }

        $validated = $request->validate([
            'exam_id' => 'nullable|integer|exists:exams,id',
        ]);

        $query = RoomAssignment::with(['room', 'instructor', 'proctor:id,name', 'exam'])
            ->where('student_id', $studentId);

        if (!empty($validated['exam_id'])) {
            $query->where('exam_id', $validated['exam_id']);
        }

        if (ProctorAccess::isProctor($user)) {
            $query->where('proctor_user_id', $user->id)->whereNotNull('room_id');
        } elseif (ProctorAccess::isOversightRole($user)) {
            $examIds = ProctorAccess::examsFor($user)->select('exams.id');
            $query->whereIn('exam_id', $examIds);
        }

        $assignment = $query->latest('id')->first();
        if (!$assignment) {
            if (!ProctorAccess::isAdministrator($user) && !ProctorAccess::isStudent($user)) {
                $existsElsewhere = RoomAssignment::where('student_id', $studentId)->exists();
                if ($existsElsewhere) {
                    abort(403, 'This student assignment is outside your authorized academic scope.');
                }
            }
            return response()->json(['error' => 'No assignment found'], 404);
        }

        return response()->json([
            'id'           => $assignment->id,
            'student_id'   => $assignment->student_id,
            'student_name' => $assignment->student_name,
            'exam_id'      => $assignment->exam_id,
            'section'      => $assignment->section,
            'program'      => $assignment->program,
            'year_level'   => $assignment->year_level,
            'room'         => $assignment->room ? [
                'id' => $assignment->room->id,
                'name' => $assignment->room->name,
                'time_slot' => $assignment->room->time_slot,
            ] : null,
            'seat_number'  => $assignment->seat_number,
            'time_slot'    => $assignment->time_slot,
            'date'         => $assignment->date,
            'instructor'   => $assignment->instructor ? [
                'id' => $assignment->instructor->id,
                'name' => $assignment->instructor->name,
            ] : null,
            'proctor'      => $assignment->proctor ? [
                'id' => $assignment->proctor->id,
                'name' => $assignment->proctor->name,
            ] : null,
        ]);
    }

    public function update(Request $request, $id)
    {
        $assignment = RoomAssignment::findOrFail($id);
        $data = $request->validate([
            'student_id' => 'sometimes|required|string|max:255',
            'student_name' => 'sometimes|required|string|max:255',
            'room_id' => 'sometimes|nullable|integer|exists:rooms,id',
            'instructor_id' => 'sometimes|nullable|integer|exists:instructors,id',
            'student_user_id' => 'sometimes|nullable|integer|exists:users,id',
            'time_slot' => 'sometimes|nullable|string|max:255',
            'date' => 'sometimes|nullable|date',
            'section' => 'sometimes|nullable|string|max:255',
            'program' => 'sometimes|nullable|string|in:BSIT,BSCS,BSIS,BLIS',
            'year_level' => 'sometimes|nullable|integer|between:1,4',
            'seat_number' => 'sometimes|nullable|string|max:50',
        ]);
        if (!empty($data['student_user_id'])) {
            if (!User::whereKey($data['student_user_id'])->where('role', 'student')->exists()) {
                return response()->json(['message' => 'Link the roster entry to a student account.'], 422);
            }
            $conflictingIdentity = RoomAssignment::where('student_user_id', $data['student_user_id'])
                ->where('student_id', '!=', $assignment->student_id)
                ->exists();
            if ($conflictingIdentity) {
                return response()->json(['message' => 'That account is already linked to a different student ID.'], 422);
            }
            $conflictingAccount = RoomAssignment::where('student_id', $assignment->student_id)
                ->whereNotNull('student_user_id')
                ->where('student_user_id', '!=', $data['student_user_id'])
                ->exists();
            if ($conflictingAccount) {
                return response()->json(['message' => 'This student ID is linked to another account. Unlink it first, then retry.'], 422);
            }
        }
        $linkingAccount = array_key_exists('student_user_id', $data);
        $values = $data;
        unset($values['student_user_id']);
        $oldValues = array_intersect_key($assignment->getAttributes(), $values);
        if ($values) $assignment->update($values);
        if ($linkingAccount) {
            DB::transaction(function () use ($request, $assignment, $data) {
                $rows = RoomAssignment::where('student_id', $assignment->student_id)->lockForUpdate()->get();
                foreach ($rows as $row) {
                    if ($row->student_user_id === $data['student_user_id']) continue;
                    $oldAccountId = $row->student_user_id;
                    $row->update(['student_user_id' => $data['student_user_id']]);
                    AuditLog::create([
                        'user_id' => auth('api')->id(),
                        'action' => 'link_student_account',
                        'resource_type' => 'RoomAssignment',
                        'resource_id' => $row->id,
                        'old_values' => ['student_user_id' => $oldAccountId],
                        'new_values' => ['student_user_id' => $data['student_user_id']],
                        'ip_address' => $request->ip(),
                        'user_agent' => $request->userAgent(),
                    ]);
                }
            });
        } elseif ($values) {
            AuditLog::create([
                'user_id' => auth('api')->id(),
                'action' => 'update_room_assignment',
                'resource_type' => 'RoomAssignment',
                'resource_id' => $assignment->id,
                'old_values' => $oldValues,
                'new_values' => $values,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        }
        $assignment->refresh();
        return response()->json($assignment->load('room', 'instructor', 'exam', 'studentUser', 'proctor'));
    }

    public function checkIn(Request $request, $id)
    {
        abort_unless(
            (bool) config('saras.enable_attendance', false),
            403,
            'Attendance recording is disabled under the approved SARAS scope.'
        );

        $assignment = RoomAssignment::findOrFail($id);
        $assignment->update([
            'attendance_status' => $request->input('attendance_status', 'present'),
            'seat_number'       => $request->input('seat_number', $assignment->seat_number),
        ]);
        return response()->json($assignment->load('room', 'instructor'));
    }

    public function proctorCheckIn(Request $request, $id)
    {
        abort_unless(
            (bool) config('saras.enable_attendance', false),
            403,
            'Attendance recording is disabled under the approved SARAS scope.'
        );

        $assignment = RoomAssignment::findOrFail($id);
        abort_unless(ProctorAccess::canAccessAssignment(auth('api')->user(), $assignment), 403, 'This student is outside your assigned roster.');
        $data = $request->validate([
            'attendance_status' => 'sometimes|in:pending,present,absent',
            'seat_number' => 'sometimes|nullable|string|max:50',
        ]);
        $assignment->update($data);
        AuditLog::create([
            'user_id' => auth('api')->id(),
            'action' => 'proctor_check_in',
            'resource_type' => 'RoomAssignment',
            'resource_id' => $assignment->id,
            'new_values' => $data,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);
        return response()->json($assignment->load('room', 'exam', 'studentUser', 'proctor'));
    }

    public function exportDoorSignagePdf(Request $request, $roomId)
    {
        $room = Room::findOrFail($roomId);
        $assignments = RoomAssignment::where('room_id', $roomId)
            ->with(['instructor', 'proctor'])
            ->orderBy('student_name')
            ->get();

        $data = [
            'room'        => $room,
            'assignments' => $assignments,
        ];

        try {
            $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.room_door_signage', $data);
            $pdf->setPaper('A4', 'portrait');
            $pdf->output();

            AuditLog::create([
                'user_id'       => auth('api')->id(),
                'action'        => 'export_door_signage_pdf',
                'resource_type' => 'Room',
                'resource_id'   => $room->id,
                'new_values'    => ['room_name' => $room->name, 'assignment_count' => $assignments->count()],
                'ip_address'    => $request->ip(),
                'user_agent'    => $request->userAgent(),
            ]);

            $cleanName = preg_replace('/[^A-Za-z0-9_\-]/', '_', $room->name);
            $fileName = "SMCC_Door_Signage_{$cleanName}.pdf";

            if ($request->boolean('preview') || $request->boolean('stream') || $request->boolean('inline')) {
                return $pdf->stream($fileName);
            }

            return $pdf->download($fileName);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('PDF Room Door Signage Export Error: ' . $e->getMessage(), [
                'room_id' => $room->id,
            ]);

            return response()->json([
                'error' => 'Failed to generate Door Signage PDF document.',
            ], 500);
        }
    }

    public function destroy($id)
    {
        RoomAssignment::findOrFail($id)->delete();
        return response()->json(['message' => 'Assignment deleted']);
    }

    /**
     * Upload CSV/XLSX to bulk-import room assignments.
     *
     * Accepted CSV columns (case-insensitive, any order):
     *   student_id, student_name, program, year_level, section, room, time_slot, date, instructor
     *
     * Example CSV row:
     *   2021-00001,Juan Dela Cruz,BSIT,3,BSIT-3A,Room 101,8:00 AM - 10:00 AM,2026-07-25,Prof. Santos
     */
    public function upload(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'file' => 'required|file|max:10240|extensions:csv,xlsx',
            'exam_id' => 'required|integer|exists:exams,id',
            'room_id' => 'required|integer|exists:rooms,id',
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => 'Upload a roster file and select a valid exam and room.', 'errors' => $validator->errors()], 422);
        }

        $file = $request->file('file');
        $ext  = strtolower($file->getClientOriginalExtension());

        try {
            if ($ext === 'xlsx') {
                $rows = $this->parseExcel($file->getRealPath());
            } else {
                $rows = $this->parseCsv($file->getRealPath());
            }
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if (empty($rows)) {
            return response()->json(['error' => 'File is empty or has no valid rows.'], 422);
        }

        $count  = 0;
        $errors = [];

        foreach ($rows as $i => $row) {
            // Normalize keys: lowercase, spaces/dashes → underscores
            $data = [];
            foreach ($row as $k => $v) {
                $key = strtolower(trim(str_replace([' ', '-'], '_', (string)$k)));
                $data[$key] = trim((string)$v);
            }

            $studentId = $data['student_id'] ?? $data['studentid'] ?? $data['id'] ?? null;
            $studentName = $data['student_name'] ?? $data['name'] ?? $data['studentname'] ?? '';
            if (!$studentId || strlen($studentId) > 64 || $studentName === '' || mb_strlen($studentName) > 255
                || collect($data)->contains(fn ($value) => mb_strlen($value) > 255)) {
                $errors[] = "Row " . ($i + 2) . ": invalid student ID, name, or field length";
                continue;
            }

            $academic = $this->normalizeAcademicFields($data);
            if ($academic['error']) {
                $errors[] = "Row " . ($i + 2) . ": " . $academic['error'];
                continue;
            }

            $roomId = (int) $request->input('room_id');

            // Resolve instructor_id from instructor name
            $instructorId = null;
            $instructorName = $data['instructor'] ?? $data['instructor_name'] ?? null;
            if ($instructorName) {
                $instructor = Instructor::firstOrCreate(
                    ['name' => $instructorName],
                    ['email' => strtolower(str_replace([' ', '.'], ['.', ''], $instructorName)) . '@smccnasipit.edu.ph', 'department' => 'CCIS']
                );
                $instructorId = $instructor->id;
            }

            // Parse date safely
            $date = null;
            if (!empty($data['date'])) {
                try { $date = \Carbon\Carbon::parse($data['date'])->toDateString(); } catch (\Exception $e) { $date = null; }
            }

            $studentUser = User::where('email', strtolower($studentId) . '@smccnasipit.edu.ph')
                ->where('role', 'student')->first();
            $assignmentValues = [
                'student_name'  => $studentName,
                'section'       => $data['section'] ?? null,
                'program'       => $academic['program'],
                'year_level'    => $academic['year_level'],
                'room_id'       => $roomId,
                'instructor_id' => $instructorId,
                'time_slot'     => $data['time_slot'] ?? $data['timeslot'] ?? $data['time'] ?? null,
                'date'          => $date,
            ];
            if ($studentUser) $assignmentValues['student_user_id'] = $studentUser->id;
            RoomAssignment::updateOrCreate(
                ['student_id' => $studentId, 'exam_id' => (int) $request->input('exam_id'), 'room_id' => $roomId],
                $assignmentValues
            );
            $count++;
        }

        $response = ['message' => "$count assignments imported", 'imported' => $count];
        if (!empty($errors)) $response['warnings'] = $errors;

        return response()->json($response);
    }

    /** Parse CSV into array of associative arrays (first row = headers) */
    private function parseCsv(string $path): array
    {
        $content = file_get_contents($path);
        if ($content === false || !mb_check_encoding($content, 'UTF-8') || str_contains($content, "\0")) {
            throw new \RuntimeException('Upload a UTF-8 CSV roster.');
        }
        $rows   = [];
        $handle = fopen($path, 'r');
        if (!$handle) throw new \Exception("Cannot open file.");

        // Skip UTF-8 BOM if present
        $bom = fread($handle, 3);
        if ($bom !== "\xEF\xBB\xBF") rewind($handle);

        $header = null;
        while (($line = fgetcsv($handle, 0, ',', '"', '')) !== false) {
            if (count($line) === 1 && trim($line[0]) === '') continue;
            if ($header === null) {
                $header = array_map('trim', $line);
                continue;
            }
            while (count($line) < count($header)) $line[] = '';
            if (count($line) !== count($header) || count($rows) >= 5000 || count($header) > 40) {
                fclose($handle);
                throw new \RuntimeException('The roster exceeds its row or column limit, or contains mismatched columns.');
            }
            $rows[] = array_combine($header, $line);
        }
        fclose($handle);
        return $rows;
    }

    private function parseExcel(string $path): array
    {
        $parsed = app(\App\Services\FileParserService::class)->parseXlsx($path);
        if (isset($parsed['error']) || !($parsed['parsed'] ?? false)) {
            throw new \RuntimeException('Upload a valid XLSX roster.');
        }
        $cells = $parsed['sheets'][0]['cells_map'] ?? [];
        $headers = [];
        $rows = [];
        foreach ($cells as $address => $cell) {
            if (!preg_match('/^([A-Z]+)([1-9][0-9]*)$/D', $address, $matches)) {
                continue;
            }
            [, $column, $number] = $matches;
            if ((int) $number > 5001 || ($cell['value_state'] ?? 'literal') !== 'literal') {
                throw new \RuntimeException('The roster must contain up to 5,000 rows of literal values.');
            }
            if ($number === '1' && trim((string) $cell['value']) !== '') {
                $headers[$column] = trim((string) $cell['value']);
            } elseif ($number !== '1') {
                $rows[$number][$column] = $cell['value'];
            }
        }
        if (count($headers) > 40 || count(array_unique($headers)) !== count($headers)) {
            throw new \RuntimeException('Use up to 40 unique roster column names.');
        }
        ksort($rows, SORT_NUMERIC);
        return array_map(function ($row) use ($headers) {
            $entry = [];
            foreach ($headers as $column => $header) {
                $entry[$header] = $row[$column] ?? '';
            }
            return $entry;
        }, $rows);
    }

    /**
     * Downloadable CSV template for bulk importing room assignments.
     */
    public function downloadTemplateCsv()
    {
        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="saras_room_assignments_template.csv"',
        ];

        $columns = ['student_id', 'student_name', 'program', 'year_level', 'section', 'room', 'time_slot', 'date', 'instructor'];
        $sampleRows = [
            ['2022-01438', 'Frenzel RG T. Ferrer', 'BSIT', '4', 'BSIT 4-A', 'Room 301', '08:00 AM - 10:00 AM', '2026-07-21', 'Prof. Rowena Dela Cruz'],
            ['2022-01439', 'Juan Dela Cruz', 'BSCS', '4', 'BSCS 4-A', 'Room 301', '08:00 AM - 10:00 AM', '2026-07-21', 'Prof. Rowena Dela Cruz'],
            ['2022-01440', 'Maria Clara Reyes', 'BLIS', '3', 'BLIS 3-B', 'Room 302', '10:00 AM - 12:00 PM', '2026-07-21', 'Prof. Rowena Dela Cruz'],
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

    private function normalizeAcademicFields(array $data): array
    {
        $programInput = strtoupper(trim((string) ($data['program'] ?? $data['course'] ?? '')));
        $yearInput = trim((string) ($data['year_level'] ?? $data['yearlevel'] ?? $data['year'] ?? ''));
        $section = trim((string) ($data['section'] ?? ''));
        $derivedProgram = null;
        $derivedYear = null;

        if ($section !== '' && preg_match('/\b(BSIT|BSCS|BSIS|BLIS)[\s-]*([1-4])(?:ST|ND|RD|TH)?(?:\s*YEAR)?/i', $section, $matches)) {
            $derivedProgram = strtoupper($matches[1]);
            $derivedYear = (int) $matches[2];
        }

        if ($programInput !== '' && !in_array($programInput, ['BSIT', 'BSCS', 'BSIS', 'BLIS'], true)) {
            return ['program' => null, 'year_level' => null, 'error' => "invalid program '{$programInput}'"];
        }

        $yearLevel = null;
        if ($yearInput !== '') {
            if (!preg_match('/^([1-4])(?:st|nd|rd|th)?(?:\s*year)?$/i', $yearInput, $yearMatches)) {
                return ['program' => null, 'year_level' => null, 'error' => "invalid year_level '{$yearInput}'"];
            }
            $yearLevel = (int) $yearMatches[1];
        }

        $program = $programInput !== '' ? $programInput : $derivedProgram;
        $yearLevel ??= $derivedYear;
        if (!$program || !$yearLevel) {
            return ['program' => null, 'year_level' => null, 'error' => 'program and year_level are missing and could not be inferred from section'];
        }

        return ['program' => $program, 'year_level' => $yearLevel, 'error' => null];
    }
}
