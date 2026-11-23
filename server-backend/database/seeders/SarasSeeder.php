<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Instructor;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\Exam;
use App\Models\ExamSkill;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\TestCase;

class SarasSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Create admin user
        User::updateOrCreate(
            ['email' => 'admin@smccnasipit.edu.ph'],
            [
                'name'     => 'SARAS Administrator',
                'password' => bcrypt('admin123'),
                'role'     => 'admin',
            ]
        );

        // 2. Create faculty user
        $faculty = User::updateOrCreate(
            ['email' => 'rdelacruz@smccnasipit.edu.ph'],
            [
                'name'     => 'Prof. Rowena Dela Cruz',
                'password' => bcrypt('faculty123'),
                'role'     => 'proctor',
            ]
        );
        User::updateOrCreate(
            ['email' => 'proctor@smccnasipit.edu.ph'],
            [
                'name'     => 'Prof. Rowena Dela Cruz (Proctor)',
                'password' => bcrypt('proctor123'),
                'role'     => 'proctor',
            ]
        );
        User::updateOrCreate(
            ['email' => 'faculty@smccnasipit.edu.ph'],
            [
                'name'     => 'Faculty Member',
                'password' => bcrypt('faculty123'),
                'role'     => 'proctor',
            ]
        );

        // 3. Create student user
        $student = User::updateOrCreate(
            ['email' => '2022-01438@smccnasipit.edu.ph'],
            [
                'name'       => 'Frenzel RG T. Ferrer',
                'student_id' => '2022-01438',
                'password'   => bcrypt('student123'),
                'role'       => 'student',
            ]
        );
        User::updateOrCreate(
            ['email' => 'fferrer@smccnasipit.edu.ph'],
            [
                'name'       => 'Frenzel RG T. Ferrer',
                'student_id' => '2022-01438',
                'password'   => bcrypt('student123'),
                'role'       => 'student',
            ]
        );
        User::updateOrCreate(
            ['email' => 'student@smccnasipit.edu.ph'],
            [
                'name'       => 'Student Candidate',
                'student_id' => '2022-01430',
                'password'   => bcrypt('student123'),
                'role'       => 'student',
            ]
        );

        // Additional sample students
        $students = [
            ['email' => 'jdelacruz@smccnasipit.edu.ph', 'name' => 'Juan Dela Cruz', 'student_id' => '2022-01431'],
            ['email' => 'mreyes@smccnasipit.edu.ph', 'name' => 'Maria Reyes', 'student_id' => '2022-01432'],
            ['email' => 'pbautista@smccnasipit.edu.ph', 'name' => 'Pedro Bautista', 'student_id' => '2022-01433'],
        ];
        foreach ($students as $s) {
            User::updateOrCreate(
                ['email' => $s['email']],
                [
                    'name'       => $s['name'],
                    'student_id' => $s['student_id'],
                    'password'   => bcrypt('student123'),
                    'role'       => 'student',
                ]
            );
        }

        // 4. Create instructor
        $instructor = Instructor::updateOrCreate(
            ['email' => 'rdelacruz@smccnasipit.edu.ph'],
            [
                'name'       => 'Prof. Rowena Dela Cruz',
                'department' => 'CCIS',
            ]
        );

        // 5. Create room
        $room = Room::updateOrCreate(
            ['name' => 'Room 301'],
            ['capacity' => 30, 'time_slot' => '08:00 AM - 10:00 AM']
        );

        // 6. Create room assignment
        RoomAssignment::updateOrCreate(
            ['student_id' => '2022-01438'],
            [
                'student_name'  => 'Frenzel RG T. Ferrer',
                'student_user_id' => $student->id,
                'section'       => 'BSIT 4-A',
                'room_id'       => $room->id,
                'instructor_id' => $instructor->id,
                'time_slot'     => '08:00 AM - 10:00 AM',
                'date'          => '2026-07-21',
            ]
        );

        // 7. Create exam
        // 7. Create Institutional Year-Level Exams
        $y1a = Exam::updateOrCreate(
            ['code' => 'REV-2026-Y1A'],
            [
                'name'                  => '1st Year Practical Revalida — Word Track',
                'year_level'            => '1st Year',
                'track'                 => 'word_track',
                'required_skills_count' => 3,
                'date'                  => '2026-07-21',
                'deadline'              => '2026-07-25 17:00:00',
                'status'                => 'active',
                'created_by'            => $faculty->id,
            ]
        );
        ExamSkill::updateOrCreate(['exam_id' => $y1a->id, 'skill_type' => 'word'], ['task_description' => 'Document Formatting & Typography', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y1a->id, 'skill_type' => 'database'], ['task_description' => 'Database Design & SQL', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y1a->id, 'skill_type' => 'programming'], ['task_description' => 'C Language Problem Solving', 'programming_language' => 'c', 'enabled' => true]);

        $y1b = Exam::updateOrCreate(
            ['code' => 'REV-2026-Y1B'],
            [
                'name'                  => '1st Year Practical Revalida — Excel Track',
                'year_level'            => '1st Year',
                'track'                 => 'excel_track',
                'required_skills_count' => 3,
                'date'                  => '2026-07-21',
                'deadline'              => '2026-07-25 17:00:00',
                'status'                => 'active',
                'created_by'            => $faculty->id,
            ]
        );
        ExamSkill::updateOrCreate(['exam_id' => $y1b->id, 'skill_type' => 'spreadsheet'], ['task_description' => 'Spreadsheet Modeling & Formulas', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y1b->id, 'skill_type' => 'database'], ['task_description' => 'Database Design & SQL', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y1b->id, 'skill_type' => 'programming'], ['task_description' => 'C Language Problem Solving', 'programming_language' => 'c', 'enabled' => true]);

        $y2a = Exam::updateOrCreate(
            ['code' => 'REV-2026-Y2A'],
            [
                'name'                  => '2nd Year Practical Revalida — Word Track',
                'year_level'            => '2nd Year',
                'track'                 => 'word_track',
                'required_skills_count' => 3,
                'date'                  => '2026-07-21',
                'deadline'              => '2026-07-25 17:00:00',
                'status'                => 'active',
                'created_by'            => $faculty->id,
            ]
        );
        ExamSkill::updateOrCreate(['exam_id' => $y2a->id, 'skill_type' => 'word'], ['task_description' => 'Document Formatting & Layout', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y2a->id, 'skill_type' => 'database'], ['task_description' => 'Database Design & SQL Queries', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y2a->id, 'skill_type' => 'programming'], ['task_description' => 'Java Object-Oriented Programming', 'programming_language' => 'java', 'enabled' => true]);

        $y3 = Exam::updateOrCreate(
            ['code' => 'REV-2026-Y3'],
            [
                'name'                  => '3rd Year Practical Revalida — Web Systems',
                'year_level'            => '3rd Year',
                'track'                 => 'standard',
                'required_skills_count' => 2,
                'date'                  => '2026-07-21',
                'deadline'              => '2026-07-25 17:00:00',
                'status'                => 'active',
                'created_by'            => $faculty->id,
            ]
        );
        ExamSkill::updateOrCreate(['exam_id' => $y3->id, 'skill_type' => 'spreadsheet'], ['task_description' => 'Advanced Spreadsheet Modeling & Analytics', 'enabled' => true]);
        ExamSkill::updateOrCreate(['exam_id' => $y3->id, 'skill_type' => 'web_development'], ['task_description' => 'Full-Stack Web Development (HTML, CSS, JS, PHP with MySQL)', 'programming_language' => 'php', 'enabled' => true]);

        // Default Active Exam: 4th Year Practical Revalida
        $exam = Exam::updateOrCreate(
            ['code' => 'REV-2026-MY'],
            [
                'name'                  => 'Practical Revalida Examination 2026 — 4th Year',
                'year_level'            => '4th Year',
                'track'                 => 'standard',
                'required_skills_count' => 2,
                'date'                  => '2026-07-21',
                'deadline'              => '2026-07-25 17:00:00',
                'status'                => 'active',
                'created_by'            => $faculty->id,
            ]
        );

        // 4th Year Skills: Spreadsheet + Web Development
        ExamSkill::updateOrCreate(
            ['exam_id' => $exam->id, 'skill_type' => 'spreadsheet'],
            ['task_description' => 'Spreadsheet Modeling & Pivot Analysis', 'enabled' => true]
        );
        ExamSkill::updateOrCreate(
            ['exam_id' => $exam->id, 'skill_type' => 'web_development'],
            ['task_description' => 'Full-Stack Web Application (HTML, CSS, JS, PHP with MySQL)', 'programming_language' => 'php', 'enabled' => true]
        );

        // Link sample student room assignment to active exam
        RoomAssignment::where('student_id', '2022-01438')->update(['exam_id' => $exam->id]);

        // 8. Create Comprehensive Rubrics for the Active Exam
        $rubric = Rubric::updateOrCreate(
            ['exam_id' => $exam->id],
            [
                'name'       => 'CCIS Practical Revalida Assessment Rubric',
                'created_by' => $faculty->id,
                'version'    => 1,
            ]
        );

        // Clean existing criteria before re-seeding
        $rubric->criteria()->delete();

        // ── Programming Criteria with Test Cases ──
        $cProg1 = RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'programming',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Input/Output Test Suites Execution',
            'description' => 'Automated test suite execution in Judge0 sandbox runner',
            'max_points'  => 35,
            'weight'      => 35,
            'rule_config' => ['timeout' => 5],
        ]);

        TestCase::create([
            'rubric_criterion_id' => $cProg1->id,
            'input'               => "5\n3",
            'expected_output'     => "8",
            'description'         => 'Standard input test case',
            'points'              => 15,
            'is_hidden'           => false,
        ]);

        TestCase::create([
            'rubric_criterion_id' => $cProg1->id,
            'input'               => "-10\n25",
            'expected_output'     => "15",
            'description'         => 'Negative number boundary condition test',
            'points'              => 20,
            'is_hidden'           => true,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'programming',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Code Structure & Syntax Validation',
            'description' => 'Zero syntax errors and modular functions/classes',
            'max_points'  => 25,
            'weight'      => 25,
            'rule_config' => ['require_functions' => true],
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'programming',
            'eval_type'   => 'ai_assisted',
            'criteria'    => 'Algorithmic Correctness & Time Complexity',
            'description' => 'AI evaluation of algorithmic approach and edge-case handling',
            'max_points'  => 25,
            'weight'      => 25,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'programming',
            'eval_type'   => 'manual',
            'criteria'    => 'Documentation & Clean Code Style',
            'description' => 'Docstrings and naming conventions',
            'max_points'  => 15,
            'weight'      => 15,
        ]);

        // ── Spreadsheet Criteria ──
        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'spreadsheet',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Required Lookup & Statistical Formulas',
            'description' => 'Verification of SUM, AVERAGE, IF, and VLOOKUP formula presence',
            'max_points'  => 40,
            'weight'      => 40,
            'rule_config' => [
                'required_formulas' => ['SUM', 'AVERAGE', 'IF', 'VLOOKUP'],
                'min_rows'          => 8,
            ],
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'spreadsheet',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Data Visualization & Chart Integration',
            'description' => 'Presence of embedded visual chart/graph',
            'max_points'  => 20,
            'weight'      => 20,
            'rule_config' => ['require_chart' => true],
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'spreadsheet',
            'eval_type'   => 'ai_assisted',
            'criteria'    => 'Workbook Financial Model Coherence',
            'description' => 'AI evaluation of sheet structure and data integrity',
            'max_points'  => 40,
            'weight'      => 40,
        ]);

        // ── Database Criteria ──
        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'database',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Relational Schema & Foreign Keys',
            'description' => 'Verification of students, courses, enrollments tables and FK constraints',
            'max_points'  => 40,
            'weight'      => 40,
            'rule_config' => [
                'required_tables'      => ['students', 'courses', 'enrollments'],
                'require_foreign_keys' => true,
            ],
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'database',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Data Retrieval & JOIN Queries',
            'description' => 'Verification of valid SELECT statements with JOIN/GROUP BY clauses',
            'max_points'  => 30,
            'weight'      => 30,
            'rule_config' => ['required_queries' => ['SELECT', 'JOIN']],
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'database',
            'eval_type'   => 'ai_assisted',
            'criteria'    => 'Normalization & Query Optimization',
            'description' => 'AI assessment of 3NF compliance and index design',
            'max_points'  => 30,
            'weight'      => 30,
        ]);

        // ── Word Criteria ──
        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'word',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Required Section Headings & Word Count',
            'description' => 'Verification of Introduction, Methodology, Results, Conclusion headings',
            'max_points'  => 40,
            'weight'      => 40,
            'rule_config' => [
                'required_headings' => ['Introduction', 'Methodology', 'Results', 'Conclusion'],
                'min_words'         => 150,
                'min_paragraphs'    => 4,
            ],
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'word',
            'eval_type'   => 'ai_assisted',
            'criteria'    => 'Technical Substance & Grammar',
            'description' => 'AI evaluation of report coherence and technical depth',
            'max_points'  => 40,
            'weight'      => 40,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'word',
            'eval_type'   => 'manual',
            'criteria'    => 'Visual Formatting & Hierarchy',
            'description' => 'Font hierarchy and margins',
            'max_points'  => 20,
            'weight'      => 20,
        ]);

        // ── Web Development Criteria (HTML, CSS, JS, PHP, SQL) ──
        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'web_development',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Frontend HTML5 Semantic Markup & Forms',
            'description' => 'Presence of semantic layout elements, functional input forms, and data controls',
            'rule_config' => ['check' => 'frontend_structure'],
            'max_points'  => 20,
            'weight'      => 20,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'web_development',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Visual Styling & Responsive CSS Design',
            'description' => 'External stylesheet linkage, UI box model hierarchy, and responsive layout styling',
            'rule_config' => ['check' => 'styling_and_layout'],
            'max_points'  => 20,
            'weight'      => 20,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'web_development',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Client-Side Interactivity & JavaScript Logic',
            'description' => 'DOM event listeners, client-side validation routines, and dynamic manipulation',
            'rule_config' => ['check' => 'client_interactivity'],
            'max_points'  => 15,
            'weight'      => 15,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'web_development',
            'eval_type'   => 'deterministic',
            'criteria'    => 'Backend PHP Architecture & Request Handling',
            'description' => 'Zero PHP syntax errors, clean request routing, and session state management',
            'rule_config' => ['check' => 'backend_processing'],
            'max_points'  => 25,
            'weight'      => 25,
        ]);

        RubricCriterion::create([
            'rubric_id'   => $rubric->id,
            'skill_type'  => 'web_development',
            'eval_type'   => 'ai_assisted',
            'criteria'    => 'Relational Database Schema & CRUD Integration',
            'description' => 'Database persistence layer using PDO/MySQLi and SQL data operations',
            'max_points'  => 20,
            'weight'      => 20,
        ]);

        $this->command->info('SARAS comprehensive seed data with dynamic rubric assertions and test cases created successfully!');
    }
}
