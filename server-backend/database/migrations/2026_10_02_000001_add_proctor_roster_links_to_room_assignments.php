<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('room_assignments', function (Blueprint $table) {
            $table->foreignId('exam_id')->nullable()->after('student_name')->constrained()->nullOnDelete();
            $table->foreignId('student_user_id')->nullable()->after('exam_id')->constrained('users')->nullOnDelete();
            $table->foreignId('proctor_user_id')->nullable()->after('student_user_id')->constrained('users')->nullOnDelete();
            $table->unique(['student_id', 'exam_id', 'room_id'], 'room_assignment_student_exam_room_unique');
            $table->index(['proctor_user_id', 'exam_id', 'room_id'], 'room_assignment_proctor_roster_index');
            $table->index(['student_user_id', 'exam_id'], 'room_assignment_student_exam_index');
        });

        DB::table('users')->where('role', 'faculty')->update(['role' => 'proctor']);
    }

    public function down(): void
    {
        DB::table('users')->where('role', 'proctor')->update(['role' => 'faculty']);

        Schema::table('room_assignments', function (Blueprint $table) {
            $table->dropUnique('room_assignment_student_exam_room_unique');
            $table->dropIndex('room_assignment_proctor_roster_index');
            $table->dropIndex('room_assignment_student_exam_index');
            $table->dropConstrainedForeignId('exam_id');
            $table->dropConstrainedForeignId('student_user_id');
            $table->dropConstrainedForeignId('proctor_user_id');
        });
    }
};
