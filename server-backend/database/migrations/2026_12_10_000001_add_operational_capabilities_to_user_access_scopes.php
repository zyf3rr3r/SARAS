<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_access_scopes', function (Blueprint $table) {
            if (!Schema::hasColumn('user_access_scopes', 'can_manage_exams')) {
                $table->boolean('can_manage_exams')->default(false)->after('can_release_results');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_manage_rosters')) {
                $table->boolean('can_manage_rosters')->default(false)->after('can_manage_exams');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_manage_proctors')) {
                $table->boolean('can_manage_proctors')->default(false)->after('can_manage_rosters');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_manage_technical_config')) {
                $table->boolean('can_manage_technical_config')->default(false)->after('can_manage_proctors');
            }
        });
    }

    public function down(): void
    {
        Schema::table('user_access_scopes', function (Blueprint $table) {
            $columns = array_values(array_filter([
                'can_manage_exams',
                'can_manage_rosters',
                'can_manage_proctors',
                'can_manage_technical_config',
            ], fn (string $col) => Schema::hasColumn('user_access_scopes', $col)));

            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
