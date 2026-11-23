<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('programs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('program_id')->constrained('programs')->cascadeOnDelete();
            $table->string('code', 64);
            $table->string('name');
            $table->string('assessment_type', 64)->default('practical_revalida');
            $table->string('year_level', 32)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['program_id', 'code']);
        });

        Schema::create('user_access_scopes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('department_id')->nullable()->constrained('departments')->cascadeOnDelete();
            $table->foreignId('program_id')->nullable()->constrained('programs')->cascadeOnDelete();
            $table->foreignId('course_id')->nullable()->constrained('courses')->cascadeOnDelete();
            $table->foreignId('revalida_cycle_id')->nullable()->constrained('revalida_cycles')->cascadeOnDelete();
            $table->string('scope_role', 32)->default('oversight');
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'department_id')) {
                $table->foreignId('department_id')->nullable()->after('role')->constrained('departments')->nullOnDelete();
            }
            if (!Schema::hasColumn('users', 'program_id')) {
                $table->foreignId('program_id')->nullable()->after('department_id')->constrained('programs')->nullOnDelete();
            }
        });

        Schema::table('exams', function (Blueprint $table) {
            if (!Schema::hasColumn('exams', 'department_id')) {
                $table->foreignId('department_id')->nullable()->after('revalida_cycle_id')->constrained('departments')->nullOnDelete();
            }
            if (!Schema::hasColumn('exams', 'program_id')) {
                $table->foreignId('program_id')->nullable()->after('department_id')->constrained('programs')->nullOnDelete();
            }
            if (!Schema::hasColumn('exams', 'course_id')) {
                $table->foreignId('course_id')->nullable()->after('program_id')->constrained('courses')->nullOnDelete();
            }
            if (!Schema::hasColumn('exams', 'semester')) {
                $table->string('semester', 32)->nullable()->after('year_level');
            }
        });

        Schema::table('submissions', function (Blueprint $table) {
            if (!Schema::hasColumn('submissions', 'rubric_id')) {
                $table->foreignId('rubric_id')->nullable()->after('exam_id')->constrained('rubrics')->nullOnDelete();
            }
            if (!Schema::hasColumn('submissions', 'rubric_version')) {
                $table->unsignedInteger('rubric_version')->nullable()->after('rubric_id');
            }
        });

        Schema::table('final_scores', function (Blueprint $table) {
            if (!Schema::hasColumn('final_scores', 'rubric_id')) {
                $table->foreignId('rubric_id')->nullable()->after('submission_id')->constrained('rubrics')->nullOnDelete();
            }
            if (!Schema::hasColumn('final_scores', 'rubric_version')) {
                $table->unsignedInteger('rubric_version')->nullable()->after('rubric_id');
            }
        });

        Schema::table('audit_logs', function (Blueprint $table) {
            if (!Schema::hasColumn('audit_logs', 'criterion_id')) {
                $table->unsignedBigInteger('criterion_id')->nullable()->after('resource_id');
            }
            if (!Schema::hasColumn('audit_logs', 'supporting_evidence')) {
                $table->text('supporting_evidence')->nullable()->after('remark');
            }
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropColumn(['criterion_id', 'supporting_evidence']);
        });

        Schema::table('final_scores', function (Blueprint $table) {
            $table->dropConstrainedForeignId('rubric_id');
            $table->dropColumn('rubric_version');
        });

        Schema::table('submissions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('rubric_id');
            $table->dropColumn('rubric_version');
        });

        Schema::table('exams', function (Blueprint $table) {
            $table->dropConstrainedForeignId('course_id');
            $table->dropConstrainedForeignId('program_id');
            $table->dropConstrainedForeignId('department_id');
            $table->dropColumn('semester');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('program_id');
            $table->dropConstrainedForeignId('department_id');
        });

        Schema::dropIfExists('user_access_scopes');
        Schema::dropIfExists('courses');
        Schema::dropIfExists('programs');
        Schema::dropIfExists('departments');
    }
};
