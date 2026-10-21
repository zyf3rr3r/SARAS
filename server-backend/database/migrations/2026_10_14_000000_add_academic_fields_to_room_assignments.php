<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('room_assignments', function (Blueprint $table) {
            $table->string('program', 10)->nullable()->after('section');
            $table->unsignedTinyInteger('year_level')->nullable()->after('program');
            $table->index(['program', 'year_level'], 'room_assignment_academic_filter_index');
        });

        DB::table('room_assignments')
            ->select(['id', 'section', 'program', 'year_level'])
            ->orderBy('id')
            ->chunkById(200, function ($assignments): void {
                foreach ($assignments as $assignment) {
                    if (!$assignment->section || ($assignment->program && $assignment->year_level)) {
                        continue;
                    }

                    if (!preg_match('/\b(BSIT|BSCS|BSIS|BLIS)[\s-]*([1-4])(?:ST|ND|RD|TH)?(?:\s*YEAR)?/i', $assignment->section, $matches)) {
                        continue;
                    }

                    DB::table('room_assignments')->where('id', $assignment->id)->update([
                        'program' => $assignment->program ?: strtoupper($matches[1]),
                        'year_level' => $assignment->year_level ?: (int) $matches[2],
                    ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('room_assignments', function (Blueprint $table) {
            $table->dropIndex('room_assignment_academic_filter_index');
            $table->dropColumn(['program', 'year_level']);
        });
    }
};
