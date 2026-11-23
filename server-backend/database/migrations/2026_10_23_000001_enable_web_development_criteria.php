<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $checks = [
            'Frontend HTML5 Semantic Markup & Forms' => 'frontend_structure',
            'Visual Styling & Responsive CSS Design' => 'styling_and_layout',
            'Client-Side Interactivity & JavaScript Logic' => 'client_interactivity',
            'Backend PHP Architecture & Request Handling' => 'backend_processing',
        ];

        foreach ($checks as $criterion => $check) {
            DB::table('rubric_criteria')
                ->where('skill_type', 'web_development')
                ->where('criteria', $criterion)
                ->whereNull('rule_config')
                ->update(['rule_config' => json_encode(['check' => $check])]);
        }
    }

    public function down(): void
    {
    }
};
