<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('submission_criterion_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('submission_id')->constrained('submissions')->cascadeOnDelete();
            $table->foreignId('rubric_id')->nullable()->constrained('rubrics')->nullOnDelete();
            $table->unsignedInteger('rubric_version')->default(1);
            $table->foreignId('rubric_criterion_id')->nullable()->constrained('rubric_criteria')->nullOnDelete();
            $table->string('criterion_code', 64)->nullable();
            $table->string('category', 64);
            $table->string('criterion_name');
            $table->text('criterion_description')->nullable();
            $table->string('eval_type', 32)->default('deterministic');
            $table->decimal('awarded_points', 6, 2)->nullable();
            $table->decimal('max_points', 6, 2)->default(10.00);
            $table->text('criterion_feedback')->nullable();
            $table->string('source', 32)->default('deterministic');
            $table->foreignId('evaluated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('evaluated_at')->nullable();
            $table->timestamps();

            $table->index(['submission_id', 'rubric_criterion_id'], 'sub_criterion_score_lookup_idx');
        });

        Schema::create('score_adjustment_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('submission_id')->constrained('submissions')->cascadeOnDelete();
            $table->foreignId('submission_criterion_score_id')->nullable()->constrained('submission_criterion_scores')->nullOnDelete();
            $table->foreignId('rubric_criterion_id')->nullable()->constrained('rubric_criteria')->nullOnDelete();
            $table->string('criterion_code', 64)->nullable();
            $table->string('criterion_name')->nullable();
            $table->decimal('previous_score', 6, 2)->nullable();
            $table->decimal('new_score', 6, 2);
            $table->decimal('max_points', 6, 2)->nullable();
            $table->foreignId('evaluator_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('justification');
            $table->text('supporting_evidence')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['submission_id', 'created_at'], 'score_adj_history_sub_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('score_adjustment_histories');
        Schema::dropIfExists('submission_criterion_scores');
    }
};
