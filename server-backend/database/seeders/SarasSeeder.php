<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class SarasSeeder extends Seeder
{
    public function run(): void
    {
        // Create admin user
        \App\Models\User::updateOrCreate(
            ['email' => 'admin@smccnasipit.edu.ph'],
            [
                'name'     => 'SARAS Administrator',
                'password' => bcrypt('admin123'),
                'role'     => 'admin',
            ]
        );

        // Create faculty user
        \App\Models\User::updateOrCreate(
            ['email' => 'rdelacruz@smccnasipit.edu.ph'],
            [
                'name'     => 'Prof. Rowena Dela Cruz',
                'password' => bcrypt('faculty123'),
                'role'     => 'faculty',
            ]
        );

        // Create student user
        $student = \App\Models\User::updateOrCreate(
            ['email' => 'fferrer@smccnasipit.edu.ph'],
            [
                'name'     => 'Frenzel RG T. Ferrer',
                'password' => bcrypt('student123'),
                'role'     => 'student',
            ]
        );

        // Create instructor
        $instructor = \App\Models\Instructor::updateOrCreate(
            ['email' => 'rdelacruz@smccnasipit.edu.ph'],
            [
                'name'       => 'Prof. Rowena Dela Cruz',
                'department' => 'CCIS',
            ]
        );

        // Create room
        $room = \App\Models\Room::updateOrCreate(
            ['name' => 'Room 301'],
            ['capacity' => 30, 'time_slot' => '08:00 AM - 10:00 AM']
        );

        // Create room assignment
        \App\Models\RoomAssignment::updateOrCreate(
            ['student_id' => '2022-01438'],
            [
                'student_name'  => 'Frenzel RG T. Ferrer',
                'section'       => 'BSIT 4-A',
                'room_id'       => $room->id,
                'instructor_id' => $instructor->id,
                'time_slot'     => '08:00 AM - 10:00 AM',
                'date'          => '2026-07-21',
            ]
        );

        // Create exam
        $faculty = \App\Models\User::where('role', 'faculty')->first();
        $exam = \App\Models\Exam::updateOrCreate(
            ['code' => 'REV-2026-MY'],
            [
                'name'       => 'Practical Revalida Examination 2026 — Midyear',
                'year_level' => 'BSIT 4',
                'date'       => '2026-07-21',
                'deadline'   => '2026-07-25 17:00:00',
                'status'     => 'active',
                'created_by' => $faculty?->id,
            ]
        );

        // Create exam skills
        foreach (['word', 'spreadsheet', 'programming', 'database'] as $skill) {
            \App\Models\ExamSkill::updateOrCreate(
                ['exam_id' => $exam->id, 'skill_type' => $skill],
                ['enabled' => true]
            );
        }

        $this->command->info('SARAS seed data created successfully!');
    }
}
