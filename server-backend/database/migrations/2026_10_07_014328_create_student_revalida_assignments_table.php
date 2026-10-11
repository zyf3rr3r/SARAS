<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_revalida_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('revalida_cycle_id')->constrained('revalida_cycles')->cascadeOnDelete();
            $table->string('status', 30)->default('assigned'); // assigned, in_progress, completed
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['student_id', 'revalida_cycle_id'], 'student_cycle_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_revalida_assignments');
    }
};
