<?php

namespace Database\Seeders;

use App\Models\Course;
use App\Models\Department;
use App\Models\Exam;
use App\Models\Program;
use App\Models\User;
use Illuminate\Database\Seeder;

class AcademicStructureSeeder extends Seeder
{
    public function run(): void
    {
        $dept = Department::firstOrCreate(
            ['code' => 'CCIS'],
            [
                'name'      => 'College of Computing and Information Sciences',
                'is_active' => true,
            ]
        );

        $progIt = Program::firstOrCreate(
            ['code' => 'BSIT', 'department_id' => $dept->id],
            [
                'name'      => 'Bachelor of Science in Information Technology',
                'is_active' => true,
            ]
        );

        $progCs = Program::firstOrCreate(
            ['code' => 'BSCS', 'department_id' => $dept->id],
            [
                'name'      => 'Bachelor of Science in Computer Science',
                'is_active' => true,
            ]
        );

        $progIs = Program::firstOrCreate(
            ['code' => 'BSIS', 'department_id' => $dept->id],
            [
                'name'      => 'Bachelor of Science in Information Systems',
                'is_active' => true,
            ]
        );

        Course::firstOrCreate(
            ['code' => 'IT411', 'program_id' => $progIt->id],
            [
                'name'            => 'Systems Integration and Architecture (Revalida)',
                'assessment_type' => 'practical_revalida',
                'year_level'      => '4th Year',
                'is_active'       => true,
            ]
        );

        User::whereNull('department_id')->update([
            'department_id' => $dept->id,
            'program_id'    => $progIt->id,
        ]);

        Exam::whereNull('department_id')->update([
            'department_id' => $dept->id,
            'program_id'    => $progIt->id,
        ]);
    }
}
