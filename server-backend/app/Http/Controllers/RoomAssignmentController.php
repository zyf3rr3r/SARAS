<?php
namespace App\Http\Controllers;

use App\Models\Room;
use App\Models\Instructor;
use App\Models\RoomAssignment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class RoomAssignmentController extends Controller
{
    public function index()
    {
        return response()->json(RoomAssignment::with('room', 'instructor')->latest()->get());
    }

    public function show($id)
    {
        return response()->json(RoomAssignment::with('room', 'instructor')->findOrFail($id));
    }

    public function lookup($studentId)
    {
        $assignment = RoomAssignment::with('room', 'instructor')
            ->where('student_id', $studentId)->first();
        if (!$assignment) return response()->json(['error' => 'No assignment found'], 404);

        return response()->json([
            'student_id'   => $assignment->student_id,
            'student_name' => $assignment->student_name,
            'section'      => $assignment->section,
            'room'         => $assignment->room?->name ?? $assignment->room_id,
            'time_slot'    => $assignment->time_slot,
            'instructor'   => $assignment->instructor?->name ?? null,
        ]);
    }

    public function update(Request $request, $id)
    {
        $assignment = RoomAssignment::findOrFail($id);
        $assignment->update($request->only([
            'student_id', 'student_name', 'room_id', 'instructor_id', 'time_slot', 'date', 'section'
        ]));
        return response()->json($assignment->load('room', 'instructor'));
    }

    public function checkIn(Request $request, $id)
    {
        $assignment = RoomAssignment::findOrFail($id);
        $assignment->update([
            'attendance_status' => $request->input('attendance_status', 'present'),
            'seat_number'       => $request->input('seat_number', $assignment->seat_number),
        ]);
        return response()->json($assignment->load('room', 'instructor'));
    }

    public function exportDoorSignagePdf($roomId)
    {
        $room = Room::findOrFail($roomId);
        $assignments = RoomAssignment::where('room_id', $roomId)
            ->with('instructor')
            ->orderBy('student_name')
            ->get();

        $data = [
            'room'        => $room,
            'assignments' => $assignments,
        ];

        try {
            $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.room_door_signage', $data);
            $pdf->setPaper('A4', 'portrait');
            $cleanName = preg_replace('/[^A-Za-z0-9_\-]/', '_', $room->name);
            $fileName = "SMCC_Door_Signage_{$cleanName}.pdf";

            if (request()->boolean('preview') || request()->boolean('stream') || request()->boolean('inline')) {
                return $pdf->stream($fileName);
            }

            return $pdf->download($fileName);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('PDF Room Door Signage Export Error: ' . $e->getMessage(), [
                'room_id' => $room->id,
                'trace'   => $e->getTraceAsString(),
            ]);

            return response()->json([
                'error'   => 'Failed to generate Door Signage PDF document: ' . $e->getMessage(),
                'details' => config('app.debug') ? $e->getTraceAsString() : null,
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
     *   student_id, student_name, section, room, time_slot, date, instructor
     *
     * Example CSV row:
     *   2021-00001,Juan Dela Cruz,BSIT-3A,Room 101,8:00 AM - 10:00 AM,2026-07-25,Prof. Santos
     */
    public function upload(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'file' => 'required|file',
        ]);
        if ($validator->fails()) {
            return response()->json(['error' => 'No file uploaded.'], 400);
        }

        $file = $request->file('file');
        $ext  = strtolower($file->getClientOriginalExtension());

        try {
            if (in_array($ext, ['xlsx', 'xls'])) {
                $rows = $this->parseExcel($file->getRealPath());
            } else {
                $rows = $this->parseCsv($file->getRealPath());
            }
        } catch (\Exception $e) {
            Log::error('CSV upload parse error: ' . $e->getMessage());
            return response()->json(['error' => 'Could not parse file: ' . $e->getMessage()], 422);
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
            if (!$studentId) {
                $errors[] = "Row " . ($i + 2) . ": missing student_id";
                continue;
            }

            // Resolve room_id from room name
            $roomId = null;
            $roomName = $data['room'] ?? $data['room_name'] ?? null;
            if ($roomName) {
                $room = Room::firstOrCreate(['name' => $roomName], ['capacity' => 30]);
                $roomId = $room->id;
            }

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

            RoomAssignment::updateOrCreate(
                ['student_id' => $studentId],
                [
                    'student_name'  => $data['student_name'] ?? $data['name'] ?? $data['studentname'] ?? 'Unknown',
                    'section'       => $data['section'] ?? null,
                    'room_id'       => $roomId,
                    'instructor_id' => $instructorId,
                    'time_slot'     => $data['time_slot'] ?? $data['timeslot'] ?? $data['time'] ?? null,
                    'date'          => $date,
                ]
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

    /** Parse Excel using Python openpyxl */
    private function parseExcel(string $path): array
    {
        $script = base_path('scripts/parsers/parse_xlsx.py');
        $output = shell_exec("python3 " . escapeshellarg($script) . " " . escapeshellarg($path) . " 2>&1");
        $data   = json_decode($output, true);
        if (!is_array($data)) throw new \Exception("Excel parse failed: " . ($output ?? 'no output'));
        return $data;
    }
}
