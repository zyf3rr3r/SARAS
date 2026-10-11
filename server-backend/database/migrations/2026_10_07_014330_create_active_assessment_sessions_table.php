<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('active_assessment_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('revalida_cycle_id')->nullable()->constrained('revalida_cycles')->nullOnDelete();
            $table->foreignId('exam_id')->nullable()->constrained('exams')->nullOnDelete();
            $table->string('session_token', 128)->unique();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('last_activity_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->string('status', 30)->default('ACTIVE'); // ACTIVE, COMPLETED, EXPIRED, TERMINATED, RESET_BY_PROCTOR, RESET_BY_ADMIN
            $table->string('ip_address', 45)->nullable();
            $table->text('device_info')->nullable();
            $table->foreignId('terminated_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('termination_reason')->nullable();
            $table->timestamps();

            $table->index(['student_id', 'status'], 'student_session_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('active_assessment_sessions');
    }
};
