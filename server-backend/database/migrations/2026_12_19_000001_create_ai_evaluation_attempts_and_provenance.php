<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ai_assessments', function (Blueprint $table) {
            if (!Schema::hasColumn('ai_assessments', 'model_digest')) {
                $table->string('model_digest', 128)->nullable()->after('model_used');
            }
            if (!Schema::hasColumn('ai_assessments', 'attempt_count')) {
                $table->unsignedInteger('attempt_count')->default(1)->after('status');
            }
            if (!Schema::hasColumn('ai_assessments', 'provenance')) {
                $table->json('provenance')->nullable()->after('prompt_version');
            }
        });

        if (!Schema::hasTable('ai_evaluation_attempts')) {
            Schema::create('ai_evaluation_attempts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('submission_id')->constrained('submissions')->cascadeOnDelete();
                $table->foreignId('ai_assessment_id')->nullable()->constrained('ai_assessments')->nullOnDelete();
                $table->unsignedInteger('attempt_number');
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('trigger_source', 32)->default('orchestrator');
                $table->string('model_requested', 128);
                $table->string('model_reported', 128)->nullable();
                $table->string('model_digest', 128)->nullable();
                $table->string('quantization', 32)->nullable();
                $table->string('prompt_version', 64)->nullable();
                $table->string('schema_version', 64)->nullable();
                $table->string('parser_version', 64)->nullable();
                $table->unsignedBigInteger('rubric_id')->nullable();
                $table->unsignedInteger('rubric_version')->nullable();
                $table->string('status', 32);
                $table->boolean('inference_enabled')->default(false);
                $table->boolean('think_enabled')->default(false);
                $table->json('generation_settings')->nullable();
                $table->string('input_sha256', 64)->nullable();
                $table->string('system_prompt_sha256', 64)->nullable();
                $table->string('response_sha256', 64)->nullable();
                $table->json('submission_file_hashes')->nullable();
                $table->boolean('injection_signals_detected')->default(false);
                $table->json('injection_signals')->nullable();
                $table->json('rejected_proposals')->nullable();
                $table->unsignedInteger('prompt_eval_count')->nullable();
                $table->unsignedInteger('eval_count')->nullable();
                $table->unsignedInteger('duration_ms')->nullable();
                $table->text('error_message')->nullable();
                $table->timestamp('attempted_at');

                $table->unique(['submission_id', 'attempt_number'], 'ai_eval_attempts_sub_num_uq');
                $table->index(['ai_assessment_id'], 'ai_eval_attempts_assessment_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_evaluation_attempts');

        Schema::table('ai_assessments', function (Blueprint $table) {
            $columns = array_values(array_filter(
                ['model_digest', 'attempt_count', 'provenance'],
                fn (string $col) => Schema::hasColumn('ai_assessments', $col)
            ));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
