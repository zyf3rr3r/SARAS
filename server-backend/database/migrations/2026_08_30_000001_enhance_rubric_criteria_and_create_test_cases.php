<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rubric_criteria', function (Blueprint $table) {
            $table->string('eval_type')->default('deterministic')->after('skill_type');
            $table->json('rule_config')->nullable()->after('description');
        });

        Schema::create('test_cases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rubric_criterion_id')->constrained('rubric_criteria')->cascadeOnDelete();
            $table->text('input')->nullable();
            $table->text('expected_output');
            $table->boolean('is_hidden')->default(false);
            $table->decimal('points', 5, 2)->default(10.00);
            $table->string('description')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('test_cases');

        Schema::table('rubric_criteria', function (Blueprint $table) {
            $table->dropColumn(['eval_type', 'rule_config']);
        });
    }
};
