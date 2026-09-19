<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('exam_id')->constrained('exams')->cascadeOnDelete();
            $table->enum('skill_area', ['word', 'spreadsheet', 'programming', 'database']);
            $table->enum('status', ['submitted', 'queued', 'processing', 'checking', 'checked', 'checks_done', 'ai_grading', 'ai_done', 'provisional', 'faculty_review', 'flagged', 'graded', 'grading_failed'])->default('submitted');
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('submissions');
    }
};
