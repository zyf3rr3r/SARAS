<?php
namespace App\Http\Controllers;

use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ExamController extends Controller
{
    public function index()
    {
        $exams = Exam::with('skills', 'creator')->latest()->get();
        return response()->json($exams);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name'       => 'required|string|max:255',
            'code'       => 'required|string|unique:exams',
            'year_level' => 'nullable|string',
            'date'       => 'nullable|date',
            'deadline'   => 'nullable|date',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $exam = Exam::create([
            'name'       => $request->name,
            'code'       => $request->code,
            'year_level' => $request->year_level,
            'date'       => $request->date,
            'deadline'   => $request->deadline,
            'status'     => 'draft',
            'created_by' => auth('api')->id(),
        ]);

        if ($request->has('skills')) {
            foreach ($request->skills as $skill) {
                ExamSkill::create([
                    'exam_id'          => $exam->id,
                    'skill_type'       => $skill['skill_type'],
                    'task_description' => $skill['task_description'] ?? null,
                ]);
            }
        }

        AuditLog::create(['user_id' => auth('api')->id(), 'action' => 'create_exam', 'resource_type' => 'Exam', 'resource_id' => $exam->id]);
        return response()->json($exam->load('skills'), 201);
    }

    public function show($id)
    {
        $exam = Exam::with('skills', 'creator')->findOrFail($id);
        return response()->json($exam);
    }

    public function update(Request $request, $id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update($request->only(['name', 'code', 'year_level', 'date', 'deadline']));
        return response()->json($exam);
    }

    public function destroy($id)
    {
        Exam::findOrFail($id)->delete();
        return response()->json(['message' => 'Exam deleted']);
    }

    public function activate($id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update(['status' => 'active']);
        return response()->json(['message' => 'Exam activated', 'exam' => $exam]);
    }

    public function close($id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update(['status' => 'closed']);
        return response()->json(['message' => 'Exam closed', 'exam' => $exam]);
    }

    public function skills($id)
    {
        $exam = Exam::with('skills')->findOrFail($id);
        return response()->json($exam->skills);
    }
}
