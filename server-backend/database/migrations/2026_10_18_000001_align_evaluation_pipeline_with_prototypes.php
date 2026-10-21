<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('submission_files', function (Blueprint $table) {
            if (!Schema::hasColumn('submission_files', 'file_hash_sha256')) {
                $table->string('file_hash_sha256', 64)->nullable()->index()->after('mime_type');
            }
        });

        Schema::table('rubric_criteria', function (Blueprint $table) {
            if (!Schema::hasColumn('rubric_criteria', 'criterion_code')) {
                $table->string('criterion_code', 32)->nullable()->after('rubric_id');
            }
            if (!Schema::hasColumn('rubric_criteria', 'sort_order')) {
                $table->unsignedSmallInteger('sort_order')->default(0)->after('weight');
            }
        });

        Schema::table('deterministic_checks', function (Blueprint $table) {
            if (!Schema::hasColumn('deterministic_checks', 'rubric_criterion_id')) {
                $table->foreignId('rubric_criterion_id')
                    ->nullable()
                    ->after('submission_id')
                    ->constrained('rubric_criteria')
                    ->nullOnDelete();
            }
            if (!Schema::hasColumn('deterministic_checks', 'criterion_code')) {
                $table->string('criterion_code', 32)->nullable()->after('rubric_criterion_id');
            }
            if (!Schema::hasColumn('deterministic_checks', 'eval_type')) {
                $table->string('eval_type', 20)->default('deterministic')->after('check_type');
            }
            if (!Schema::hasColumn('deterministic_checks', 'evaluation_status')) {
                $table->string('evaluation_status', 20)->default('NEEDS_REVIEW')->after('status');
            }
            if (!Schema::hasColumn('deterministic_checks', 'max_score')) {
                $table->decimal('max_score', 5, 2)->nullable()->after('score');
            }
            if (!Schema::hasColumn('deterministic_checks', 'ai_recommended_score')) {
                $table->decimal('ai_recommended_score', 5, 2)->nullable()->after('max_score');
            }
            if (!Schema::hasColumn('deterministic_checks', 'faculty_override_score')) {
                $table->decimal('faculty_override_score', 5, 2)->nullable()->after('ai_recommended_score');
            }
            if (!Schema::hasColumn('deterministic_checks', 'parser_version')) {
                $table->string('parser_version', 32)->nullable()->after('details');
            }
        });

        Schema::table('ai_assessments', function (Blueprint $table) {
            if (!Schema::hasColumn('ai_assessments', 'status')) {
                $table->string('status', 32)->default('completed')->after('model_used');
            }
            if (!Schema::hasColumn('ai_assessments', 'justification')) {
                $table->text('justification')->nullable()->after('confidence');
            }
            if (!Schema::hasColumn('ai_assessments', 'prompt_version')) {
                $table->string('prompt_version', 32)->nullable()->after('rubric_breakdown');
            }
            if (!Schema::hasColumn('ai_assessments', 'duration_ms')) {
                $table->unsignedInteger('duration_ms')->nullable()->after('prompt_version');
            }
            if (!Schema::hasColumn('ai_assessments', 'error_message')) {
                $table->text('error_message')->nullable()->after('duration_ms');
            }
        });

        Schema::table('final_scores', function (Blueprint $table) {
            if (!Schema::hasColumn('final_scores', 'awarded_points')) {
                $table->decimal('awarded_points', 6, 2)->nullable()->after('submission_id');
            }
            if (!Schema::hasColumn('final_scores', 'max_points')) {
                $table->decimal('max_points', 6, 2)->nullable()->after('awarded_points');
            }
            if (!Schema::hasColumn('final_scores', 'unresolved_points')) {
                $table->decimal('unresolved_points', 6, 2)->default(0)->after('max_points');
            }
            if (!Schema::hasColumn('final_scores', 'percentage_score')) {
                $table->decimal('percentage_score', 5, 2)->nullable()->after('final_score');
            }
        });
    }

    public function down(): void
    {
        Schema::table('final_scores', function (Blueprint $table) {
            $table->dropColumn(['awarded_points', 'max_points', 'unresolved_points', 'percentage_score']);
        });

        Schema::table('ai_assessments', function (Blueprint $table) {
            $table->dropColumn(['status', 'justification', 'prompt_version', 'duration_ms', 'error_message']);
        });

        Schema::table('deterministic_checks', function (Blueprint $table) {
            $table->dropForeign(['rubric_criterion_id']);
            $table->dropColumn([
                'rubric_criterion_id',
                'criterion_code',
                'eval_type',
                'evaluation_status',
                'max_score',
                'ai_recommended_score',
                'faculty_override_score',
                'parser_version',
            ]);
        });

        Schema::table('rubric_criteria', function (Blueprint $table) {
            $table->dropColumn(['criterion_code', 'sort_order']);
        });

        Schema::table('submission_files', function (Blueprint $table) {
            $table->dropColumn(['file_hash_sha256']);
        });
    }
};
