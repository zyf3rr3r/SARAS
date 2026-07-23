<?php
namespace App\Http\Controllers;

use App\Models\Submission;
use App\Models\DeterministicCheck;
use App\Models\AiAssessment;
use App\Models\FinalScore;
use App\Models\AuditLog;
use Illuminate\Http\Request;

class GradingController extends Controller
{
    /**
     * Run deterministic checks on a submission.
     * In production this would dispatch a job to parse DOCX/XLSX/Code/SQL.
     */
    public function runChecks($id)
    {
        $submission = Submission::findOrFail($id);
        $submission->update(['status' => 'processing']);

        // Simulate deterministic checks (replace with real parsers in production)
        $checks = $this->simulateChecks($submission->skill_area);
        foreach ($checks as $check) {
            DeterministicCheck::updateOrCreate(
                ['submission_id' => $submission->id, 'check_type' => $check['check_type']],
                $check
            );
        }

        $submission->update(['status' => 'checks_done']);
        return response()->json(['message' => 'Checks completed', 'checks' => $checks]);
    }

    public function getChecks($id)
    {
        $checks = DeterministicCheck::where('submission_id', $id)->get();
        return response()->json($checks);
    }

    /**
     * Run AI assessment via Ollama.
     * In production this calls the Ollama HTTP API.
     */
    public function runAiAssessment($id)
    {
        $submission = Submission::with('files')->findOrFail($id);

        $modelMap = [
            'word'        => 'llama3.1',
            'spreadsheet' => 'qwen3',
            'programming' => 'qwen2.5-coder',
            'database'    => 'qwen2.5-coder',
        ];
        $model = $modelMap[$submission->skill_area] ?? 'llama3.1';

        // Simulate AI assessment (replace with real Ollama call in production)
        $score = rand(60, 98);
        $confidence = rand(75, 99);

        $assessment = AiAssessment::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'model_used'  => $model,
                'score'       => $score,
                'confidence'  => $confidence,
                'feedback'    => $this->generateFeedback($submission->skill_area, $score),
                'assessed_at' => now(),
            ]
        );

        $submission->update(['status' => 'ai_done']);

        // Auto-create provisional score
        FinalScore::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'ai_score'    => $score,
                'final_score' => $score,
                'status'      => 'provisional',
            ]
        );

        $submission->update(['status' => 'provisional']);
        return response()->json($assessment);
    }

    public function getAiAssessment($id)
    {
        $assessment = AiAssessment::where('submission_id', $id)->firstOrFail();
        return response()->json($assessment);
    }

    public function startGrading($id)
    {
        $this->runChecks($id);
        return $this->runAiAssessment($id);
    }

    public function gradingStatus($id)
    {
        $submission = Submission::with('deterministicChecks', 'aiAssessment', 'finalScore')->findOrFail($id);
        return response()->json([
            'status'      => $submission->status,
            'checks'      => $submission->deterministicChecks,
            'ai'          => $submission->aiAssessment,
            'final_score' => $submission->finalScore,
        ]);
    }

    public function confirmScore(Request $request, $id)
    {
        $submission = Submission::findOrFail($id);
        $finalScore = FinalScore::where('submission_id', $id)->firstOrFail();

        $finalScore->update([
            'faculty_score'    => $request->faculty_score ?? $finalScore->ai_score,
            'final_score'      => $request->faculty_score ?? $finalScore->ai_score,
            'faculty_feedback' => $request->feedback,
            'reviewed_by'      => auth('api')->id(),
            'status'           => $request->has('faculty_score') ? 'overridden' : 'confirmed',
            'confirmed_at'     => now(),
        ]);

        $submission->update(['status' => 'graded']);

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'confirm_score',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
        ]);

        return response()->json(['message' => 'Score confirmed', 'final_score' => $finalScore]);
    }

    private function simulateChecks(string $skillArea): array
    {
        $checksByArea = [
            'word'        => ['document_structure', 'formatting', 'word_count', 'content_requirements'],
            'spreadsheet' => ['formula_presence', 'data_validation', 'chart_presence', 'cell_values'],
            'programming' => ['syntax_validation', 'code_structure', 'required_imports', 'code_execution'],
            'database'    => ['query_syntax', 'query_execution', 'result_validation', 'schema_compliance'],
        ];

        $checks = [];
        foreach ($checksByArea[$skillArea] ?? [] as $checkType) {
            $passed = rand(0, 10) > 2;
            $checks[] = [
                'submission_id' => null,
                'check_type'    => $checkType,
                'status'        => $passed ? 'passed' : 'failed',
                'score'         => $passed ? rand(8, 10) : rand(0, 5),
                'details'       => json_encode(['message' => $passed ? 'Check passed' : 'Check failed']),
            ];
        }
        return $checks;
    }

    private function generateFeedback(string $skillArea, int $score): string
    {
        if ($score >= 90) return "Excellent work on the $skillArea task. All major requirements met with high quality.";
        if ($score >= 75) return "Good work on the $skillArea task. Most requirements met with minor issues.";
        if ($score >= 60) return "Satisfactory work on the $skillArea task. Several areas need improvement.";
        return "The $skillArea submission needs significant improvement. Please review the requirements.";
    }
}
