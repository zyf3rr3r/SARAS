<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('final_scores', function (Blueprint $table) {
            $table->decimal('proctor_score', 5, 2)->nullable()->after('faculty_score');
            $table->text('proctor_feedback')->nullable()->after('faculty_feedback');
            $table->boolean('is_released')->default(false)->after('confirmed_at');
            $table->timestamp('released_at')->nullable()->after('is_released');
            $table->foreignId('released_by')->nullable()->after('released_at')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('final_scores', function (Blueprint $table) {
            $table->dropForeign(['released_by']);
            $table->dropColumn(['proctor_score', 'proctor_feedback', 'is_released', 'released_at', 'released_by']);
        });
    }
};
