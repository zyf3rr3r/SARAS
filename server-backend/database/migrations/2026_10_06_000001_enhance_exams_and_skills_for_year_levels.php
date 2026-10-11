<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            $table->string('track', 50)->nullable()->after('year_level');
            $table->unsignedTinyInteger('required_skills_count')->nullable()->default(3)->after('track');
        });

        // Allow 'web_development' in skill types by converting enums to varchar(50)
        // Works seamlessly across MySQL, PostgreSQL, and SQLite
        Schema::table('exam_skills', function (Blueprint $table) {
            $table->string('skill_type', 50)->change();
            $table->string('programming_language', 50)->nullable()->after('skill_type');
        });

        Schema::table('submissions', function (Blueprint $table) {
            $table->string('skill_area', 50)->change();
        });

        Schema::table('rubric_criteria', function (Blueprint $table) {
            $table->string('skill_type', 50)->change();
        });
    }

    public function down(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            $table->dropColumn(['track', 'required_skills_count']);
        });

        Schema::table('exam_skills', function (Blueprint $table) {
            $table->dropColumn('programming_language');
        });
    }
};
