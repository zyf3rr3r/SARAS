<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_access_scopes', function (Blueprint $table) {
            if (!Schema::hasColumn('user_access_scopes', 'can_edit_rubrics')) {
                $table->boolean('can_edit_rubrics')->default(false)->after('scope_role');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_approve_rubrics')) {
                $table->boolean('can_approve_rubrics')->default(false)->after('can_edit_rubrics');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_modify_scores')) {
                $table->boolean('can_modify_scores')->default(false)->after('can_approve_rubrics');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_validate_scores')) {
                $table->boolean('can_validate_scores')->default(false)->after('can_modify_scores');
            }
            if (!Schema::hasColumn('user_access_scopes', 'can_release_results')) {
                $table->boolean('can_release_results')->default(false)->after('can_validate_scores');
            }
        });
    }

    public function down(): void
    {
        Schema::table('user_access_scopes', function (Blueprint $table) {
            $table->dropColumn([
                'can_edit_rubrics',
                'can_approve_rubrics',
                'can_modify_scores',
                'can_validate_scores',
                'can_release_results',
            ]);
        });
    }
};
