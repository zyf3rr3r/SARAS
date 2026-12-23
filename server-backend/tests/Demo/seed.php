<?php

use App\Models\{Department, Exam, ExamSkill, Program, RevalidaCycle, Room, RoomAssignment,
    Rubric, RubricCriterion, StudentRevalidaAssignment, User, UserAccessScope};

if (!isset($app, $id, $host) || $host !== "saras-demo-$id-sql" || PHP_SAPI !== 'cli') {
    throw new RuntimeException('Use the demo launcher.');
}

$department = Department::create(['code' => 'CCIS', 'name' => 'College of Computing', 'is_active' => true]);
$program = Program::create([
    'department_id' => $department->id, 'code' => 'BSIT', 'name' => 'BS Information Technology', 'is_active' => true,
]);
$scope = ['department_id' => $department->id, 'program_id' => $program->id];
$password = getenv('SARAS_DEMO_PASSWORD');
$staff = [];
foreach (['proctor', 'faculty', 'admin', 'edp', 'program_chair', 'dean'] as $role) {
    $access = match ($role) {
        'edp', 'admin' => [],
        'dean' => ['department_id' => $department->id],
        default => $scope,
    };
    $user = User::create($access + [
        'name' => 'Demo ' . ($role === 'edp' ? 'EDP' : ucwords(str_replace('_', ' ', $role))),
        'email' => "$role@saras.example.test", 'role' => $role, 'password' => $password,
    ]);
    $staff[$role] = $user;
    if (in_array($role, ['program_chair', 'dean'], true)) {
        UserAccessScope::create($access + ['user_id' => $user->id, 'scope_role' => 'oversight']);
    }
}

$tasks = [
    'word' => 'Write a report of at least 300 words. Use the Title style, an Objectives heading, consistent body text and a page number field in the footer.',
    'spreadsheet' => 'Use the Sales Report worksheet and the supplied five items. Calculate line totals in D2:D6 and the grand total in D7.',
    'database' => 'Create the students table and insert the four sample records. Select student_id and full_name for year 2, ordered by student_id ascending.',
    'programming' => 'Write count_even or countEven in Python, Java or C. Return the number of even integers in the input, including zero and negative even numbers.',
];
$rules = [
    'word' => [
        ['WP-01', 'Styled document title', 4, 'document_title'],
        ['WP-02', 'Objectives heading', 4, 'required_heading', ['heading' => 'Objectives']],
        ['WP-03', 'Consistent body font', 4, 'consistent_body_font'],
        ['WP-04', 'Page number field', 4, 'page_number_field'],
        ['WP-05', 'At least 300 words', 4, 'min_words', ['min_words' => 300]],
    ],
    'spreadsheet' => [
        ['SS-01', 'Sales Report worksheet', 4, 'required_worksheet'],
        ['SS-02', 'Column headings', 4, 'required_headers', [
            'headers' => ['Item', 'Quantity', 'Unit Price', 'Line Total'],
        ]],
        ['SS-03', 'Five input rows', 4, 'reference_input_data', [
            'columns' => ['A', 'B', 'C'],
            'rows' => [['Keyboard', 3, 750], ['Mouse', 5, 350], ['USB Drive', 4, 420],
                ['Headset', 2, 1450], ['Webcam', 1, 2350]],
        ]],
        ['SS-04', 'Line totals', 4, 'line_total_formulas', [
            'formulas' => ['D2' => 'B2*C2', 'D3' => 'B3*C3', 'D4' => 'B4*C4', 'D5' => 'B5*C5', 'D6' => 'B6*C6'],
        ]],
        ['SS-05', 'Grand total', 4, 'grand_total_formula', ['cell' => 'D7', 'expected' => 'SUM(D2:D6)']],
    ],
    'database' => [
        ['DB-01', 'Students table', 4, 'db_table'],
        ['DB-02', 'Columns and types', 4, 'db_schema'],
        ['DB-03', 'Four required records', 4, 'db_records'],
        ['DB-04', 'Selected columns', 4, 'db_projection'],
        ['DB-05', 'Year filter and sort order', 4, 'db_query'],
    ],
    'programming' => [
        ['PROG-01', 'Valid syntax', 4, 'syntax'],
        ['PROG-02', 'Function signature', 4, 'signature'],
        ['PROG-03', 'Six functional test cases', 12, 'test_cases'],
    ],
];

$cycle = RevalidaCycle::create(['school_year_label' => 'Demo 2026-2027', 'status' => 'active', 'is_active' => true]);
$admin = $staff['admin'];
$exams = [];
$size = $loadSize ?: 10;
$split = intdiv($size, 2);
$rosters = ($argv[1] ?? '') === 'seed-accuracy'
    ? ['A' => ['proctor', range(1, $split)], 'B' => ['faculty', range($split + 1, $size)]]
    : ['A' => ['proctor', [1, 2, 5]], 'B' => ['faculty', [3, 4]]];
foreach ($rosters as $lab => [$role, $students]) {
    $proctor = $staff[$role];
    $exam = Exam::create($scope + [
        'revalida_cycle_id' => $cycle->id, 'name' => "IT Practice Exam $lab", 'code' => "DEMO-$lab",
        'year_level' => '4', 'required_skills_count' => 4, 'status' => 'active',
        'date' => now()->subMinute(), 'deadline' => now()->addDay(), 'created_by' => $admin->id,
    ]);
    $exams[$lab] = $exam->id;
    $rubric = Rubric::create([
        'exam_id' => $exam->id, 'name' => "Lab $lab | Four competencies", 'created_by' => $proctor->id,
        'status' => 'approved', 'version' => 1, 'approved_by' => $proctor->id, 'approved_at' => now(),
    ]);
    $order = 0;
    foreach ($tasks as $skill => $task) {
        ExamSkill::create(['exam_id' => $exam->id, 'skill_type' => $skill, 'task_description' => $task, 'enabled' => true]);
        foreach ($rules[$skill] as $rule) {
            [$code, $title, $points, $check] = $rule;
            $config = ['check' => $check] + ($rule[4] ?? []);
            if ($skill === 'spreadsheet') {
                $config['sheet'] = 'Sales Report';
            }
            RubricCriterion::create([
                'rubric_id' => $rubric->id, 'criterion_code' => $code, 'skill_type' => $skill,
                'criteria' => $title, 'max_points' => $points, 'weight' => $points * 5,
                'eval_type' => 'deterministic', 'sort_order' => ++$order, 'rule_config' => $config,
            ]);
        }
    }
    $room = Room::create(['name' => "Demo Lab $lab", 'capacity' => max(20, count($students))]);
    foreach ($students as $number) {
        $student = User::create($scope + [
            'name' => $number === 5 ? 'Grading Sample' : "Practice Student $number",
            'email' => "student$number@saras.example.test", 'student_id' => sprintf('2026-%05d', $number),
            'role' => 'student', 'password' => $password,
        ]);
        RoomAssignment::create([
            'exam_id' => $exam->id, 'room_id' => $room->id, 'student_id' => $student->student_id,
            'student_name' => $student->name, 'student_user_id' => $student->id,
            'proctor_user_id' => $proctor->id, 'seat_number' => "PC-$number", 'program' => 'BSIT', 'year_level' => 4,
        ]);
        StudentRevalidaAssignment::create([
            'student_id' => $student->id, 'revalida_cycle_id' => $cycle->id,
            'status' => 'assigned', 'assigned_by' => $admin->id,
        ]);
    }
}
echo json_encode($exams, JSON_THROW_ON_ERROR);
