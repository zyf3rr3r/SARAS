<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('room_assignments', function (Blueprint $table) {
            if (!Schema::hasColumn('room_assignments', 'attendance_status')) {
                $table->string('attendance_status')->default('pending')->after('section'); // pending, present, absent
            }
            if (!Schema::hasColumn('room_assignments', 'seat_number')) {
                $table->string('seat_number')->nullable()->after('attendance_status'); // e.g. PC-01
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('room_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('room_assignments', 'attendance_status')) {
                $table->dropColumn('attendance_status');
            }
            if (Schema::hasColumn('room_assignments', 'seat_number')) {
                $table->dropColumn('seat_number');
            }
        });
    }
};
