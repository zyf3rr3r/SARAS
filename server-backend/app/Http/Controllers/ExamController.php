<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class ExamController extends Controller
{
    public function index()
    {
        $exams = Exam::with('skills', 'creator')->latest()->get();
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
            'name'       => 'required|string|max:255',
            'code'       => 'required|string|unique:exams,code',
            'year_level' => 'nullable|string',
            'date'       => 'nullable|date',
            'deadline'   => 'nullable|date',
            'status'     => 'nullable|in:draft,active,closed,archived',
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

        $exam = Exam::create([
            'name'       => $request->name,
            'code'       => $request->code,
            'year_level' => $request->year_level ?? '4th Year BSIT/BSCS',
            'date'       => $request->date,
            'deadline'   => $deadline,
            'status'     => $request->status ?? 'active',
            'created_by' => $userId,
        ]);

        if ($request->has('skills') && is_array($request->skills) && count($request->skills) > 0) {
            foreach ($request->skills as $skill) {
                ExamSkill::create([
                    'exam_id'          => $exam->id,
                    'skill_type'       => $skill['skill_type'],
                    'task_description' => $skill['task_description'] ?? null,
                    'enabled'          => $skill['enabled'] ?? true,
                ]);
            }
        } else {
            // Automatically initialize the 4 standard CCIS practical assessment skill areas
            $defaultSkills = [
                [
                    'skill_type' => 'word',
                    'task_description' => 'Document Formatting, Typography, Citations, and Institutional Report Layout',
                    'enabled' => true,
                ],
                [
                    'skill_type' => 'spreadsheet',
                    'task_description' => 'Advanced Workbook Modeling, Mathematical Formulas, VLOOKUP/XLOOKUP, and Statistical Tables',
                    'enabled' => true,
                ],
                [
                    'skill_type' => 'programming',
                    'task_description' => 'Algorithmic Problem Solving, Standard I/O, Data Structures, and Boundary Conditions',
                    'enabled' => true,
                ],
                [
                    'skill_type' => 'database',
                    'task_description' => '3NF Relational Database Schema Design, DDL Constraints, and Multi-Table Analytical SQL Queries',
                    'enabled' => true,
                ],
            ];

            foreach ($defaultSkills as $skill) {
                ExamSkill::create([
                    'exam_id'          => $exam->id,
                    'skill_type'       => $skill['skill_type'],
                    'task_description' => $skill['task_description'],
                    'enabled'          => $skill['enabled'],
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
        return response()->json($exam);
    }

    public function update(Request $request, $id)
    {
        $exam = Exam::findOrFail($id);
        $exam->update($request->only(['name', 'code', 'year_level', 'date', 'deadline']));
        return response()->json($exam->load('skills'));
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

    /**
     * Download task starter file / problem template for a skill area.
     */
    public function getStarterFile($id, $skillArea)
    {
        $exam = Exam::with('skills')->findOrFail($id);
        $skill = $exam->skills->firstWhere('skill_type', $skillArea);
        $taskDesc = $skill?->task_description ?? "Saint Michael College of Caraga — Practical Revalida 2026 Examination for " . strtoupper($skillArea);

        switch ($skillArea) {
            case 'programming':
                $content = "# ==============================================================================\n"
                         . "# SAINT MICHAEL COLLEGE OF CARAGA - CCIS DEPARTMENT\n"
                         . "# PRACTICAL REVALIDA EXAMINATION 2026: PROGRAMMING & ALGORITHMS\n"
                         . "# Exam Code: {$exam->code} | Examinee Starter File\n"
                         . "# ==============================================================================\n"
                         . "# INSTRUCTIONS:\n"
                         . "# 1. Read the input from standard input (sys.stdin).\n"
                         . "# 2. Implement the required functions and print the exact expected output.\n"
                         . "# 3. Ensure your solution handles boundary conditions and empty inputs.\n"
                         . "# ==============================================================================\n\n"
                         . "import sys\n\n"
                         . "def solve():\n"
                         . "    # Read input from standard input\n"
                         . "    input_data = sys.stdin.read().splitlines()\n"
                         . "    if not input_data:\n"
                         . "        return\n\n"
                         . "    # TODO: Implement your solution algorithm here\n"
                         . "    # Output your calculated result\n\n"
                         . "if __name__ == '__main__':\n"
                         . "    solve()\n";
                return response($content, 200, [
                    'Content-Type'        => 'text/x-python',
                    'Content-Disposition' => "attachment; filename=\"SMCC_Revalida_{$exam->code}_Programming_Starter.py\"",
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
