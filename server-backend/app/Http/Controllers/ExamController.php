<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\User;
use App\Support\ProctorAccess;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class ExamController extends Controller
{
    public function index(Request $request)
    {
        $query = ProctorAccess::examsFor(auth('api')->user())->with('skills', 'creator', 'revalidaCycle');
        if ($request->filled('school_year_id')) {
            $query->where('revalida_cycle_id', $request->school_year_id);
        }
        $exams = $query->latest()->get();
        return response()->json($exams);
    }

    public function store(Request $request)
    {
        // Auto-generate a unique code if not provided by client
        if (!$request->filled('code')) {
            $slug = Str::slug($request->name ?? 'EXAM');
            $cleanCode = strtoupper(substr(str_replace('-', '', $slug), 0, 8));
            $baseCode = 'REV-' . date('Y') . ($cleanCode ? "-{$cleanCode}" : '');
            
            if (Exam::where('code', $baseCode)->exists()) {
                $baseCode = 'REV-' . date('Y') . '-' . strtoupper(Str::random(5));
            }
            $request->merge(['code' => $baseCode]);
        } else {
            $request->merge(['code' => strtoupper(trim($request->code))]);
        }

        $validator = Validator::make($request->all(), [
            'name'                  => 'required|string|max:255',
            'code'                  => 'required|string|unique:exams,code',
            'year_level'            => 'nullable|string',
            'track'                 => 'nullable|string',
            'required_skills_count' => 'nullable|integer',
            'date'                  => 'nullable|date',
            'deadline'              => 'nullable|date',
            'status'                => 'nullable|in:draft,active,closed,archived',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors'  => $validator->errors()
            ], 422);
        }

        $deadline = $request->deadline;
        if (!$deadline && $request->date) {
            $timeLimit = (int)($request->time_limit ?? 180);
            try {
                $deadline = Carbon::parse($request->date)->addMinutes($timeLimit)->toDateTimeString();
            } catch (\Exception $e) {
                $deadline = null;
            }
        }

        $userId = auth('api')->id() 
            ?? User::where('role', 'admin')->value('id') 
            ?? User::first()?->id;

        $cycleId = $request->revalida_cycle_id ?? \App\Models\RevalidaCycle::activeCycle()?->id;

        $exam = Exam::create([
            'revalida_cycle_id'     => $cycleId,
            'name'                  => $request->name,
            'code'                  => $request->code,
            'year_level'            => $request->year_level ?? '4th Year BSIT',
            'track'                 => $request->track ?? null,
            'required_skills_count' => $request->required_skills_count ?? null,
            'date'                  => $request->date,
            'deadline'              => $deadline,
            'status'                => $request->status ?? 'active',
            'created_by'            => $userId,
        ]);

        if ($request->has('skills') && is_array($request->skills) && count($request->skills) > 0) {
            foreach ($request->skills as $skill) {
                ExamSkill::create([
                    'exam_id'              => $exam->id,
                    'skill_type'           => $skill['skill_type'],
                    'programming_language' => $skill['programming_language'] ?? null,
                    'task_description'     => $skill['task_description'] ?? null,
                    'enabled'              => $skill['enabled'] ?? true,
                ]);
            }
        } else {
            // Automatically initialize skills tailored to the institutional Year Level & Track
            $yl = strtolower($exam->year_level ?? '');
            $track = strtolower($exam->track ?? 'word_track');
            $defaultSkills = [];
            $targetCount = 3;

            if (str_contains($yl, '1') || str_contains($yl, 'first') || str_contains($yl, '1st')) {
                $targetCount = 3;
                $defaultSkills = [
                    [
                        'skill_type'           => ($track === 'excel_track') ? 'spreadsheet' : 'word',
                        'task_description'     => ($track === 'excel_track')
                            ? 'Spreadsheet Modeling & Dynamic Formulas'
                            : 'Document Formatting & Institutional Layout',
                        'programming_language' => null,
                        'enabled'              => true,
                    ],
                    [
                        'skill_type'           => 'database',
                        'task_description'     => 'Relational Database Schema Design & SQL Queries',
                        'programming_language' => null,
                        'enabled'              => true,
                    ],
                    [
                        'skill_type'           => 'programming',
                        'task_description'     => 'Algorithmic Problem Solving in C Language',
                        'programming_language' => 'c',
                        'enabled'              => true,
                    ],
                ];
            } elseif (str_contains($yl, '2') || str_contains($yl, 'second') || str_contains($yl, '2nd')) {
                $targetCount = 3;
                $defaultSkills = [
                    [
                        'skill_type'           => ($track === 'excel_track') ? 'spreadsheet' : 'word',
                        'task_description'     => ($track === 'excel_track')
                            ? 'Spreadsheet Modeling & Dynamic Formulas'
                            : 'Document Formatting & Institutional Layout',
                        'programming_language' => null,
                        'enabled'              => true,
                    ],
                    [
                        'skill_type'           => 'database',
                        'task_description'     => 'Relational Database Schema Design & SQL Queries',
                        'programming_language' => null,
                        'enabled'              => true,
                    ],
                    [
                        'skill_type'           => 'programming',
                        'task_description'     => 'Object-Oriented Programming in Java',
                        'programming_language' => 'java',
                        'enabled'              => true,
                    ],
                ];
            } elseif (str_contains($yl, '3') || str_contains($yl, 'third') || str_contains($yl, '3rd') ||
                      str_contains($yl, '4') || str_contains($yl, 'fourth') || str_contains($yl, '4th')) {
                $targetCount = 3;
                $defaultSkills = [
                    [
                        'skill_type'           => ($track === 'word_track') ? 'word' : 'spreadsheet',
                        'task_description'     => ($track === 'word_track')
                            ? 'Document Formatting & Institutional Layout'
                            : 'Spreadsheet Modeling, Data Analytics & Dynamic Formulas',
                        'programming_language' => null,
                        'enabled'              => true,
                    ],
                    [
                        'skill_type'           => 'database',
                        'task_description'     => 'Relational Database Schema Design & SQL Queries',
                        'programming_language' => null,
                        'enabled'              => true,
                    ],
                    [
                        'skill_type'           => 'programming',
                        'task_description'     => 'Algorithmic Problem Solving in Python',
                        'programming_language' => 'python',
                        'enabled'              => true,
                    ],
                ];
            } else {
                $targetCount = 4;
                $defaultSkills = [
                    ['skill_type' => 'word', 'task_description' => 'Document Formatting', 'programming_language' => null, 'enabled' => true],
                    ['skill_type' => 'spreadsheet', 'task_description' => 'Spreadsheet Modeling', 'programming_language' => null, 'enabled' => true],
                    ['skill_type' => 'programming', 'task_description' => 'Programming & Logic', 'programming_language' => 'python', 'enabled' => true],
                    ['skill_type' => 'database', 'task_description' => 'Database Design & SQL', 'programming_language' => null, 'enabled' => true],
                ];
            }

            if (!$exam->required_skills_count) {
                $exam->update(['required_skills_count' => $targetCount]);
            }

            foreach ($defaultSkills as $skill) {
                ExamSkill::create([
                    'exam_id'              => $exam->id,
                    'skill_type'           => $skill['skill_type'],
                    'programming_language' => $skill['programming_language'] ?? null,
                    'task_description'     => $skill['task_description'],
                    'enabled'              => $skill['enabled'],
                ]);
            }
        }

        if ($userId) {
            AuditLog::create([
                'user_id'       => $userId,
                'action'        => 'create_exam',
                'resource_type' => 'Exam',
                'resource_id'   => $exam->id
            ]);
        }

        return response()->json($exam->load('skills'), 201);
    }

    public function show($id)
    {
        $exam = Exam::with('skills', 'creator')->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        return response()->json($exam);
    }

    public function update(Request $request, $id)
    {
        $exam = Exam::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $exam->update($request->only(['name', 'code', 'year_level', 'date', 'deadline']));
        return response()->json($exam->load('skills'));
    }

    public function destroy($id)
    {
        $exam = Exam::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $exam->delete();
        return response()->json(['message' => 'Exam deleted']);
    }

    public function activate($id)
    {
        $exam = Exam::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $exam->update(['status' => 'active']);
        return response()->json(['message' => 'Exam activated', 'exam' => $exam]);
    }

    public function close($id)
    {
        $exam = Exam::findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $exam->update(['status' => 'closed']);
        return response()->json(['message' => 'Exam closed', 'exam' => $exam]);
    }

    public function skills($id)
    {
        $exam = Exam::with('skills')->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        return response()->json($exam->skills);
    }

    /**
     * Download task starter file / problem template for a skill area.
     */
    public function getStarterFile($id, $skillArea)
    {
        $exam = Exam::with('skills')->findOrFail($id);
        ProctorAccess::requireExam(auth('api')->user(), $exam);
        $skill = $exam->skills->firstWhere('skill_type', $skillArea);
        $taskDesc = $skill?->task_description ?? "Saint Michael College of Caraga — Practical Revalida 2026 Examination for " . strtoupper($skillArea);

        switch ($skillArea) {
            case 'programming':
                $lang = strtolower($skill?->programming_language ?? ($exam->year_level == 2 ? 'java' : ($exam->year_level == 1 ? 'c' : 'c')));

                if ($lang === 'c') {
                    $content = "/* ==============================================================================\n"
                             . " * SAINT MICHAEL COLLEGE OF CARAGA - CCIS DEPARTMENT\n"
                             . " * PRACTICAL REVALIDA EXAMINATION: PROGRAMMING & ALGORITHMS (C LANGUAGE)\n"
                             . " * Exam Code: {$exam->code} | Examinee Starter File: main.c\n"
                             . " * ==============================================================================\n"
                             . " * INSTRUCTIONS:\n"
                             . " * 1. Read input from standard input (scanf / fgets).\n"
                             . " * 2. Implement your solution algorithm and print the exact expected output.\n"
                             . " * 3. Return 0 on successful termination.\n"
                             . " * ============================================================================== */\n\n"
                             . "#include <stdio.h>\n"
                             . "#include <stdlib.h>\n"
                             . "#include <string.h>\n\n"
                             . "int main() {\n"
                             . "    /* TODO: Declare variables and read input */\n\n"
                             . "    /* TODO: Implement your solution algorithm */\n\n"
                             . "    return 0;\n"
                             . "}\n";
                    return response($content, 200, [
                        'Content-Type'        => 'text/x-csrc',
                        'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_main.c\"",
                    ]);
                }

                if ($lang === 'java') {
                    $content = "/* ==============================================================================\n"
                             . " * SAINT MICHAEL COLLEGE OF CARAGA - CCIS DEPARTMENT\n"
                             . " * PRACTICAL REVALIDA EXAMINATION: PROGRAMMING & ALGORITHMS (JAVA)\n"
                             . " * Exam Code: {$exam->code} | Examinee Starter File: Solution.java\n"
                             . " * ==============================================================================\n"
                             . " * INSTRUCTIONS:\n"
                             . " * 1. Keep the main class name as 'Solution'.\n"
                             . " * 2. Read input from standard input using Scanner or BufferedReader.\n"
                             . " * 3. Print the exact expected output using System.out.println.\n"
                             . " * ============================================================================== */\n\n"
                             . "import java.util.Scanner;\n\n"
                             . "public class Solution {\n"
                             . "    public static void main(String[] args) {\n"
                             . "        Scanner scanner = new Scanner(System.in);\n"
                             . "        // TODO: Read input from scanner and implement algorithm\n\n"
                             . "        scanner.close();\n"
                             . "    }\n"
                             . "}\n";
                    return response($content, 200, [
                        'Content-Type'        => 'text/x-java-source',
                        'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_Solution.java\"",
                    ]);
                }

                $content = "# ==============================================================================\n"
                         . "# SAINT MICHAEL COLLEGE OF CARAGA - CCIS DEPARTMENT\n"
                         . "# PRACTICAL REVALIDA EXAMINATION: PROGRAMMING & ALGORITHMS\n"
                         . "# Exam Code: {$exam->code} | Examinee Starter File\n"
                         . "# ==============================================================================\n\n"
                         . "import sys\n\n"
                         . "def solve():\n"
                         . "    input_data = sys.stdin.read().splitlines()\n"
                         . "    if not input_data:\n"
                         . "        return\n\n"
                         . "if __name__ == '__main__':\n"
                         . "    solve()\n";
                return response($content, 200, [
                    'Content-Type'        => 'text/x-python',
                    'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_Programming_Starter.py\"",
                ]);

            case 'web_development':
                $content = "<!DOCTYPE html>\n"
                         . "<html lang=\"en\">\n"
                         . "<head>\n"
                         . "    <meta charset=\"UTF-8\">\n"
                         . "    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n"
                         . "    <title>SMCC CCIS Revalida Web Application</title>\n"
                         . "    <link rel=\"stylesheet\" href=\"style.css\">\n"
                         . "</head>\n"
                         . "<body>\n"
                         . "    <header>\n"
                         . "        <h1>SMCC CCIS Revalida Full-Stack Application</h1>\n"
                         . "        <p>Exam Code: {$exam->code}</p>\n"
                         . "    </header>\n\n"
                         . "    <main>\n"
                         . "        <!-- TODO: Construct UI layout and interactive form -->\n"
                         . "    </main>\n\n"
                         . "    <script src=\"script.js\"></script>\n"
                         . "</body>\n"
                         . "</html>\n";
                return response($content, 200, [
                    'Content-Type'        => 'text/html',
                    'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_index.html\"",
                ]);

            case 'database':
                $content = "-- ==============================================================================\n"
                         . "-- SAINT MICHAEL COLLEGE OF CARAGA - CCIS DEPARTMENT\n"
                         . "-- PRACTICAL REVALIDA EXAMINATION 2026: DATABASE DESIGN & SQL\n"
                         . "-- Exam Code: {$exam->code} | Starter Schema Script\n"
                         . "-- ==============================================================================\n"
                         . "-- INSTRUCTIONS:\n"
                         . "-- 1. Create normalized relational tables (3NF) with primary and foreign keys.\n"
                         . "-- 2. Insert sample test records for each table.\n"
                         . "-- 3. Write data retrieval queries using JOINs and aggregations as specified.\n"
                         . "-- ==============================================================================\n\n"
                         . "-- TODO 1: CREATE TABLE statements with PRIMARY and FOREIGN KEY constraints\n\n"
                         . "-- TODO 2: INSERT statements with initial seed records\n\n"
                         . "-- TODO 3: Analytical and Reporting SELECT queries\n";
                return response($content, 200, [
                    'Content-Type'        => 'application/sql',
                    'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_Database_Starter.sql\"",
                ]);

            case 'spreadsheet':
                $csv = "Item ID,Product Name,Category,Unit Price,Quantity Sold,Total Sales,Discount Rate,Final Net Amount\n"
                     . "101,Core i7 Processor,Hardware,16500,5,=D2*E2,0.10,=F2*(1-G2)\n"
                     . "102,DDR5 32GB RAM,Hardware,6200,12,=D3*E3,0.05,=F3*(1-G3)\n"
                     . "103,1TB NVMe SSD,Hardware,4500,8,=D4*E4,0.08,=F4*(1-G4)\n"
                     . "104,27-inch 144Hz Monitor,Peripherals,11200,6,=D5*E5,0.12,=F5*(1-G5)\n"
                     . "105,Mechanical Keyboard,Peripherals,2800,15,=D6*E6,0.05,=F6*(1-G6)\n";
                return response($csv, 200, [
                    'Content-Type'        => 'text/csv',
                    'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_Spreadsheet_Dataset.csv\"",
                ]);

            case 'word':
            default:
                $content = "# SAINT MICHAEL COLLEGE OF CARAGA\n"
                         . "## College of Computing and Information Sciences\n"
                         . "### Practical Revalida Examination: Technical Documentation Report\n\n"
                         . "Exam Code: {$exam->code}\n"
                         . "Target Skill: Word Processing & Technical Reporting\n\n"
                         . "## 1. Introduction\n"
                         . "[Provide the system background, core objectives, and project overview...]\n\n"
                         . "## 2. Methodology\n"
                         . "[Describe the architectural design, technologies utilized, and implementation workflow...]\n\n"
                         . "## 3. Results & Evaluation\n"
                         . "[Document performance metrics, test results, and deterministic validation evidence...]\n\n"
                         . "## 4. Conclusion & Recommendations\n"
                         . "[Summary of project outcomes and future development recommendations...]\n";
                return response($content, 200, [
                    'Content-Type'        => 'text/plain',
                    'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_Word_Template.txt\"",
                ]);
        }
    }
}
