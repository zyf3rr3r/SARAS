<?php
namespace App\Http\Controllers;

use App\Models\RoomAssignment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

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
        $assignment = RoomAssignment::with('room', 'instructor')->where('student_id', $studentId)->first();
        if (!$assignment) return response()->json(['error' => 'No assignment found'], 404);
        return response()->json($assignment);
    }

    public function update(Request $request, $id)
    {
        $assignment = RoomAssignment::findOrFail($id);
        $assignment->update($request->only(['student_id', 'student_name', 'room_id', 'instructor_id', 'time_slot', 'date', 'section']));
        return response()->json($assignment);
    }

    public function destroy($id)
    {
        RoomAssignment::findOrFail($id)->delete();
        return response()->json(['message' => 'Assignment deleted']);
    }

    public function upload(Request $request)
    {
        $validator = Validator::make($request->all(), ['file' => 'required|file|mimes:csv,txt']);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $file = $request->file('file');
        $handle = fopen($file->getRealPath(), 'r');
        $header = fgetcsv($handle);
        $count = 0;

        while (($row = fgetcsv($handle)) !== false) {
            $data = array_combine($header, $row);
            RoomAssignment::updateOrCreate(
                ['student_id' => $data['student_id'] ?? $data[0]],
                [
                    'student_name' => $data['student_name'] ?? $data[1] ?? '',
                    'section'      => $data['section'] ?? $data[2] ?? null,
                    'time_slot'    => $data['time_slot'] ?? $data[3] ?? null,
                    'date'         => $data['date'] ?? $data[4] ?? null,
                ]
            );
            $count++;
        }

        fclose($handle);
        return response()->json(['message' => "$count assignments imported", 'imported' => $count]);
    }
}
