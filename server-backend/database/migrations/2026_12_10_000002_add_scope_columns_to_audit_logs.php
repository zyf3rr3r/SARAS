<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            if (!Schema::hasColumn('audit_logs', 'exam_id')) {
                $table->unsignedBigInteger('exam_id')->nullable()->after('criterion_id')->index();
            }
            if (!Schema::hasColumn('audit_logs', 'department_id')) {
                $table->unsignedBigInteger('department_id')->nullable()->after('exam_id')->index();
            }
            if (!Schema::hasColumn('audit_logs', 'program_id')) {
                $table->unsignedBigInteger('program_id')->nullable()->after('department_id')->index();
            }
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $columns = array_values(array_filter([
                'exam_id',
                'department_id',
                'program_id',
            ], fn (string $col) => Schema::hasColumn('audit_logs', $col)));

            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
