<?php

namespace Database\Seeders;

use App\Models\Exam;
use App\Models\RevalidaCycle;
use App\Models\StudentRevalidaAssignment;
use App\Models\User;
use Illuminate\Database\Seeder;

class RevalidaCycleSeeder extends Seeder
{
    public function run(): void
    {
        $sy2024 = RevalidaCycle::firstOrCreate(
            ['school_year_label' => 'SY 2024–2025'],
            [
                'start_date'  => '2024-08-01',
                'end_date'    => '2025-05-31',
                'status'      => 'archived',
                'is_active'   => false,
                'description' => 'Historical Academic Year 2024–2025 Revalida assessment cycle.',
            ]
        );

        $sy2025 = RevalidaCycle::firstOrCreate(
            ['school_year_label' => 'SY 2025–2026'],
            [
                'start_date'  => '2025-08-01',
                'end_date'    => '2026-05-31',
                'status'      => 'archived',
                'is_active'   => false,
                'description' => 'Historical Academic Year 2025–2026 Revalida assessment cycle.',
            ]
        );

        $sy2026 = RevalidaCycle::firstOrCreate(
            ['school_year_label' => 'SY 2026–2027'],
            [
                'start_date'  => '2026-08-01',
                'end_date'    => '2027-05-31',
                'status'      => 'active',
                'is_active'   => true,
                'description' => 'Current Active Academic Year 2026–2027 Revalida assessment cycle.',
            ]
        );

        // Associate existing exams with SY 2026-2027
        Exam::whereNull('revalida_cycle_id')->update(['revalida_cycle_id' => $sy2026->id]);

        // Assign all student users to SY 2026-2027
        $students = User::where('role', 'student')->get();
        foreach ($students as $student) {
            StudentRevalidaAssignment::firstOrCreate(
                [
                    'student_id'        => $student->id,
                    'revalida_cycle_id' => $sy2026->id,
                ],
                [
                    'status' => 'assigned',
                ]
            );
        }

        // Give candidate 2022-01438 (Frenzel Ferrer) also a historical assignment in SY 2025-2026 for testing historical views
        $frenzel = User::where('email', 'like', '%2022-01438%')
            ->orWhere('email', 'like', '%fferrer%')
            ->first();

        if ($frenzel) {
            StudentRevalidaAssignment::firstOrCreate(
                [
                    'student_id'        => $frenzel->id,
                    'revalida_cycle_id' => $sy2025->id,
                ],
                [
                    'status' => 'completed',
                ]
            );
        }
    }
}
