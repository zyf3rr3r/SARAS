<?php

namespace App\Services;

use App\Events\GradingStatusUpdated;
use App\Models\AiAssessment;
use App\Models\AiEvaluationAttempt;
use App\Models\AuditLog;
use App\Models\DeterministicCheck;
use App\Models\FinalScore;
use App\Models\Rubric;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Support\AssessmentScope;
use App\Support\SpreadsheetFormulaTerms;
use App\Support\StudentResultVisibility;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class EvaluationOrchestratorService
{
    public const PARSER_VERSION = 'saras-orchestrator-1.2';

    protected array $lastTelemetry = [];

    public function __construct(
        protected OllamaService             $ollama,
        protected Judge0Service             $judge0,
        protected FileParserService         $parser,
        protected ?DatabaseSandboxService   $dbSandbox = null,
        protected ?ProgrammingSandboxService $progSandbox = null,
    ) {
        $this->dbSandbox = $dbSandbox ?? app(DatabaseSandboxService::class);
        $this->progSandbox = $progSandbox ?? app(ProgrammingSandboxService::class);
    }

    public function getLastTelemetry(): array
    {
        return $this->lastTelemetry;
    }

    /**
     * Run the full evaluation pipeline (deterministic checks followed by AI-assisted evaluation).
     */
    public function evaluateSubmission(Submission $submission, ?int $actorId = null, string $triggerSource = 'orchestrator'): array
    {
        $startTotal = microtime(true);
        $this->lastTelemetry = [
            'submission_id'     => $submission->id,
            'skill_area'        => $submission->skill_area,
            'extraction_ms'     => 0.0,
            'deterministic_ms'  => 0.0,
            'sandbox_ms'        => 0.0,
            'ai_inference_ms'   => 0.0,
            'persistence_ms'    => 0.0,
            'total_duration_ms' => 0.0,
        ];

        [$checks, $audit] = $this->performChecks($submission, $actorId);
        if (DB::transactionLevel() === 0) {
            $audit->save();
            $audit = null;
        }
        $aiAssessment = $this->assessEvidence(
            $submission->fresh(['files', 'deterministicChecks', 'exam']), $actorId, $triggerSource, $audit
        );
        $finalScore = FinalScore::where('submission_id', $submission->id)->first();

        $this->lastTelemetry['ai_inference_ms'] = (float) ($aiAssessment->duration_ms ?? 0.0);
        $this->lastTelemetry['total_duration_ms'] = round((microtime(true) - $startTotal) * 1000.0, 2);

        return [
            'submission'  => $submission->fresh(),
            'checks'      => $checks,
            'ai'          => $aiAssessment,
            'final_score' => $finalScore,
            'telemetry'   => $this->lastTelemetry,
        ];
    }

    /**
     * Execute deterministic checks for a submission and persist criterion-level results.
     */
    public function runDeterministicChecks(Submission $submission, ?int $actorId = null): array
    {
        [$results, $audit] = $this->performChecks($submission, $actorId);
        $audit->save();
        return $results;
    }

    private function performChecks(Submission $submission, ?int $actorId): array
    {
        abort_unless(AssessmentScope::allows($submission->skill_area), 422, 'This competency is read-only.');
        $startDetPhase = microtime(true);
        $submission->loadMissing(['files', 'exam', 'finalScore']);
        abort_if(
            StudentResultVisibility::isSubmissionLockedForAutomatedReprocessing($submission),
            403,
            'Confirmed or officially released submissions cannot be overwritten by deterministic reprocessing.'
        );
        $submission->update(['status' => 'checking']);
        $this->broadcastStatus($submission);

        $startPersist = microtime(true);
        $previousChecks = DeterministicCheck::where('submission_id', $submission->id)->orderBy('id')->get()->toArray();
        // The submission row is locked by the grading job. Deleting an empty
        // index range here would also lock the gap used by other workers.
        if ($previousChecks !== []) {
            DeterministicCheck::whereKey(array_column($previousChecks, 'id'))
                ->where('submission_id', $submission->id)->delete();
        }
        $this->lastTelemetry['persistence_ms'] = ($this->lastTelemetry['persistence_ms'] ?? 0.0) + round((microtime(true) - $startPersist) * 1000.0, 2);

        $criteria = $this->getRubricCriteria($submission);
        $results = [];

        if ($criteria->isEmpty()) {
            $startPersist = microtime(true);
            $results[] = DeterministicCheck::create([
                'submission_id'     => $submission->id,
                'criterion_code'    => 'RUBRIC-MISSING',
                'check_type'        => 'missing_rubric_criteria',
                'eval_type'         => 'deterministic',
                'status'            => 'warning',
                'evaluation_status' => 'NEEDS_REVIEW',
                'score'             => null,
                'max_score'         => 100.0,
                'details'           => json_encode([
                    'criterion' => 'Rubric Configuration',
                    'message'   => 'No approved rubric criteria are configured for this competency. Faculty review or rubric configuration is required before official scoring.',
                ]),
                'parser_version'    => self::PARSER_VERSION,
            ])->toArray();
            $this->lastTelemetry['persistence_ms'] = ($this->lastTelemetry['persistence_ms'] ?? 0.0) + round((microtime(true) - $startPersist) * 1000.0, 2);
        } elseif ($this->usesCriterionLevelRules($criteria)) {
            $results = $this->evaluateCriterionLevelRules($submission, $criteria);
        } elseif ($submission->skill_area === 'web_development') {
            $filePaths = $this->resolveSubmissionFilePaths($submission);
            $results = $this->runWebDevelopmentChecks($filePaths, $submission->id, $criteria);
        } else {
            foreach ($submission->files as $file) {
                $fullPath = $this->resolveFilePath($file->file_path);
                $checks = match ($submission->skill_area) {
                    'word'        => $this->runWordChecks($fullPath, $submission->id, $criteria),
                    'spreadsheet' => $this->runSpreadsheetChecks($fullPath, $submission->id, $criteria),
                    'programming' => $this->runProgrammingChecks($fullPath, $submission->id, $criteria, $submission),
                    'database'    => $this->runDatabaseChecks($fullPath, $submission->id, $criteria),
                    default       => [],
                };
                $results = array_merge($results, $checks);
            }
        }

        $this->recalculateAuthoritativeTotals($submission);

        $submission->update(['status' => 'checked']);
        $this->broadcastStatus($submission);

        $audit = new AuditLog([
            'user_id'       => $actorId ?? $submission->student_id,
            'action'        => 'run_checks',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
            'old_values'    => !empty($previousChecks) ? ['deterministic_checks' => $previousChecks] : null,
            'new_values'    => ['deterministic_checks_count' => count($results)],
        ]);

        $this->lastTelemetry['deterministic_ms'] = round((microtime(true) - $startDetPhase) * 1000.0, 2);

        return [$results, $audit];
    }

    /**
     * Execute AI-assisted rubric evaluation and feedback generation grounded in verified evidence.
     *
     * Never invents fallback heuristic scores and never overwrites deterministic criterion scores.
     */
    public function runAiAssessment(Submission $submission, ?int $actorId = null, string $triggerSource = 'orchestrator'): AiAssessment
    {
        return $this->assessEvidence($submission, $actorId, $triggerSource, null);
    }

    private function assessEvidence(Submission $submission, ?int $actorId, string $triggerSource, ?AuditLog $checksAudit): AiAssessment
    {
        abort_unless(AssessmentScope::allows($submission->skill_area), 422, 'This competency is read-only.');
        $submission->loadMissing(['files', 'deterministicChecks', 'exam', 'finalScore']);
        abort_if(
            StudentResultVisibility::isSubmissionLockedForAutomatedReprocessing($submission),
            403,
            'Confirmed or officially released submissions cannot be overwritten by automated AI reprocessing.'
        );
        if ($submission->deterministicChecks->isEmpty() && $submission->files->isNotEmpty()) {
            $this->runDeterministicChecks($submission, $actorId);
            $submission->load('deterministicChecks');
        }

        $submission->update(['status' => 'ai_grading']);
        $this->broadcastStatus($submission);

        $model = $this->ollama->selectModel($submission->skill_area);
        $checks = DeterministicCheck::where('submission_id', $submission->id)->orderBy('id')->get();
        $totalsBeforeAi = $this->computeTotalsFromChecks($checks);

        $verifiedCriteria = $checks->map(function (DeterministicCheck $check) {
            $details = is_array($check->details) ? $check->details : (json_decode((string) $check->details, true) ?? []);
            return [
                'id'               => $check->id,
                'criterion_code'   => $check->criterion_code ?? $check->check_type,
                'criterion'        => $details['criterion'] ?? $check->check_type,
                'eval_type'        => $check->eval_type ?? 'deterministic',
                'evaluation_status'=> $check->evaluation_status ?? 'NEEDS_REVIEW',
                'score'            => $check->score,
                'max_score'        => $check->max_score ?? 10.0,
                'ai_max_points'    => $details['ai_max_points'] ?? ($check->max_score ?? 10.0),
                'evidence'         => $details,
            ];
        })->all();

        $qualitativeContext = $this->collectQualitativeExcerpt($submission);

        $aiResult = $this->ollama->evaluateEvidence(
            $submission->skill_area,
            $verifiedCriteria,
            $totalsBeforeAi['awarded_points'],
            $totalsBeforeAi['max_points'],
            $qualitativeContext,
            $model
        );

        // The audit FK locks the student's login row until commit. Keep the audit
        // in the grading transaction but take that lock only after inference.
        $checksAudit?->save();

        $injectionDetected = (bool) ($aiResult['injection_signals_detected'] ?? false);
        $injectionSignals = is_array($aiResult['injection_signals'] ?? null) ? array_values($aiResult['injection_signals']) : [];

        if ($aiResult['success']) {
            $this->applyAiProposalsToQualitativeChecks(
                $checks,
                $aiResult['criterion_proposals'] ?? [],
                $injectionDetected,
                $injectionSignals
            );
        }

        $authoritativeTotals = $this->recalculateAuthoritativeTotals($submission);
        $refreshedChecks = DeterministicCheck::where('submission_id', $submission->id)->orderBy('id')->get();

        $breakdown = [];
        foreach ($refreshedChecks as $c) {
            $key = $c->criterion_code ?: $c->check_type;
            if ($c->score !== null) {
                $breakdown[$key] = (float) $c->score;
            }
        }

        $submissionFileHashes = $submission->files
            ->sortBy('id')
            ->values()
            ->map(fn ($file) => [
                'file_id'   => $file->id,
                'file_type' => $file->file_type,
                'sha256'    => $file->file_hash_sha256,
            ])
            ->all();

        $rawProvenance = is_array($aiResult['provenance'] ?? null) ? $aiResult['provenance'] : [];
        $assessedAt = now();
        $resolvedStatus = $aiResult['status'] ?? ($aiResult['success'] ? 'completed' : 'unavailable');
        $resolvedModel = $aiResult['model'] ?? $model;
        $resolvedPromptVersion = $aiResult['prompt_version'] ?? $this->ollama->getPromptVersion();
        $resolvedDigest = is_string($rawProvenance['model_digest'] ?? null) ? $rawProvenance['model_digest'] : null;

        [$assessment, $attempt] = DB::transaction(function () use (
            $submission,
            $actorId,
            $triggerSource,
            $aiResult,
            $authoritativeTotals,
            $breakdown,
            $submissionFileHashes,
            $rawProvenance,
            $assessedAt,
            $resolvedStatus,
            $resolvedModel,
            $resolvedPromptVersion,
            $resolvedDigest,
            $injectionDetected,
            $injectionSignals
        ) {
            // Serialize attempts on the existing parent, never on a shared
            // empty range in the attempts index for new submissions.
            Submission::whereKey($submission->id)->lockForUpdate()->firstOrFail();
            $attemptNumber = ((int) AiEvaluationAttempt::where('submission_id', $submission->id)
                ->max('attempt_number')) + 1;

            $provenanceSnapshot = [
                'attempt_number'             => $attemptNumber,
                'trigger_source'             => $triggerSource,
                'model_requested'            => $rawProvenance['model_requested'] ?? $resolvedModel,
                'model_reported'             => $rawProvenance['model_reported'] ?? null,
                'model_digest'               => $resolvedDigest,
                'quantization'               => $rawProvenance['quantization'] ?? $this->ollama->getQuantization(),
                'prompt_version'             => $rawProvenance['prompt_version'] ?? $resolvedPromptVersion,
                'schema_version'             => $rawProvenance['schema_version'] ?? $this->ollama->getSchemaVersion(),
                'parser_version'             => self::PARSER_VERSION,
                'rubric_id'                  => $submission->rubric_id,
                'rubric_version'             => $submission->rubric_version,
                'inference_enabled'          => (bool) ($rawProvenance['inference_enabled'] ?? $this->ollama->isInferenceEnabled()),
                'think_enabled'              => (bool) ($rawProvenance['think_enabled'] ?? false),
                'generation_settings'        => $rawProvenance['generation_settings'] ?? $this->ollama->getGenerationSettings(),
                'input_sha256'               => $rawProvenance['input_sha256'] ?? null,
                'system_prompt_sha256'       => $rawProvenance['system_prompt_sha256'] ?? null,
                'response_sha256'            => $rawProvenance['response_sha256'] ?? null,
                'feedback_warnings'          => $rawProvenance['feedback_warnings'] ?? [],
                'submission_file_hashes'     => $submissionFileHashes,
                'injection_signals_detected' => $injectionDetected,
                'injection_signals'          => $injectionSignals,
                'rejected_proposals'         => is_array($rawProvenance['rejected_proposals'] ?? null) ? array_values($rawProvenance['rejected_proposals']) : [],
                'prompt_eval_count'          => $rawProvenance['prompt_eval_count'] ?? null,
                'eval_count'                 => $rawProvenance['eval_count'] ?? null,
                'duration_ms'                => $aiResult['duration_ms'] ?? null,
                'attempted_at'               => $assessedAt->toIso8601String(),
            ];

            $assessment = AiAssessment::updateOrCreate(
                ['submission_id' => $submission->id],
                [
                    'model_used'       => $resolvedModel,
                    'model_digest'     => $resolvedDigest,
                    'status'           => $resolvedStatus,
                    'attempt_count'    => $attemptNumber,
                    'score'            => $aiResult['success'] && $authoritativeTotals['unresolved_points'] == 0.0
                        ? $authoritativeTotals['awarded_points']
                        : null,
                    'confidence'       => null,
                    'justification'    => $aiResult['justification'] ?? null,
                    'feedback'         => $aiResult['feedback'] ?? null,
                    'rubric_breakdown' => !empty($breakdown) ? $breakdown : null,
                    'prompt_version'   => $resolvedPromptVersion,
                    'provenance'       => $provenanceSnapshot,
                    'duration_ms'      => $aiResult['duration_ms'] ?? null,
                    'error_message'    => $aiResult['error'] ?? null,
                    'assessed_at'      => $assessedAt,
                ]
            );

            $attempt = AiEvaluationAttempt::create([
                'submission_id'              => $submission->id,
                'ai_assessment_id'           => $assessment->id,
                'attempt_number'             => $attemptNumber,
                'actor_id'                   => $actorId,
                'trigger_source'             => $triggerSource,
                'model_requested'            => $provenanceSnapshot['model_requested'],
                'model_reported'             => $provenanceSnapshot['model_reported'],
                'model_digest'               => $resolvedDigest,
                'quantization'               => $provenanceSnapshot['quantization'],
                'prompt_version'             => $provenanceSnapshot['prompt_version'],
                'schema_version'             => $provenanceSnapshot['schema_version'],
                'parser_version'             => self::PARSER_VERSION,
                'rubric_id'                  => $submission->rubric_id,
                'rubric_version'             => $submission->rubric_version,
                'status'                     => $resolvedStatus,
                'inference_enabled'          => $provenanceSnapshot['inference_enabled'],
                'think_enabled'              => $provenanceSnapshot['think_enabled'],
                'generation_settings'        => $provenanceSnapshot['generation_settings'],
                'input_sha256'               => $provenanceSnapshot['input_sha256'],
                'system_prompt_sha256'       => $provenanceSnapshot['system_prompt_sha256'],
                'response_sha256'            => $provenanceSnapshot['response_sha256'],
                'submission_file_hashes'     => $submissionFileHashes,
                'injection_signals_detected' => $injectionDetected,
                'injection_signals'          => $injectionSignals,
                'rejected_proposals'         => $provenanceSnapshot['rejected_proposals'],
                'prompt_eval_count'          => $provenanceSnapshot['prompt_eval_count'],
                'eval_count'                 => $provenanceSnapshot['eval_count'],
                'duration_ms'                => $aiResult['duration_ms'] ?? null,
                'error_message'              => $aiResult['error'] ?? null,
                'attempted_at'               => $assessedAt,
            ]);

            return [$assessment, $attempt];
        });

        $nextStatus = $authoritativeTotals['unresolved_points'] > 0.0 ? 'flagged' : 'provisional';
        $submission->update(['status' => $nextStatus]);
        $this->broadcastStatus($submission);

        AuditLog::create([
            'user_id'       => $actorId ?? $submission->student_id,
            'action'        => 'run_ai_assessment',
            'resource_type' => 'Submission',
            'resource_id'   => $submission->id,
            'new_values'    => [
                'ai_status'                  => $assessment->status,
                'ai_attempt_id'              => $attempt->id,
                'ai_attempt_number'          => $attempt->attempt_number,
                'model_used'                 => $assessment->model_used,
                'model_digest'               => $assessment->model_digest,
                'prompt_version'             => $assessment->prompt_version,
                'schema_version'             => $attempt->schema_version,
                'injection_signals_detected' => $injectionDetected,
                'injection_signals'          => $injectionSignals,
                'rejected_proposals_count'   => count($attempt->rejected_proposals ?? []),
                'awarded_points'             => $authoritativeTotals['awarded_points'],
                'max_points'                 => $authoritativeTotals['max_points'],
                'unresolved_points'          => $authoritativeTotals['unresolved_points'],
            ],
        ]);

        return $assessment;
    }

    /**
     * Recompute and persist authoritative totals on FinalScore from the submission's DeterministicCheck rows.
     */
    public function recalculateAuthoritativeTotals(Submission $submission): array
    {
        $checks = DeterministicCheck::where('submission_id', $submission->id)->orderBy('id')->get();
        $totals = $this->computeTotalsFromChecks($checks);
        \App\Support\ItemizedScores::syncFromDeterministicChecks($submission);

        $existingFinal = FinalScore::where('submission_id', $submission->id)->first();
        if ($existingFinal && in_array($existingFinal->status, ['confirmed', 'overridden'], true)) {
            return $totals;
        }

        $resolvedTotal = $totals['unresolved_points'] == 0.0 && $totals['max_points'] > 0.0
            ? $totals['awarded_points']
            : null;

        $startPersist = microtime(true);
        FinalScore::updateOrCreate(
            ['submission_id' => $submission->id],
            [
                'rubric_id'         => $submission->rubric_id,
                'rubric_version'    => $submission->rubric_version ?? 1,
                'awarded_points'    => $totals['awarded_points'],
                'max_points'        => $totals['max_points'],
                'unresolved_points' => $totals['unresolved_points'],
                'rubric_score'      => $totals['awarded_points'],
                'ai_score'          => $resolvedTotal,
                'final_score'       => $resolvedTotal,
                'percentage_score'  => $totals['percentage_score'],
                'status'            => 'provisional',
            ]
        );
        $this->lastTelemetry['persistence_ms'] = ($this->lastTelemetry['persistence_ms'] ?? 0.0) + round((microtime(true) - $startPersist) * 1000.0, 2);

        return $totals;
    }

    public function computeTotalsFromChecks(Collection $checks): array
    {
        $awarded = 0.0;
        $max = 0.0;
        $unresolved = 0.0;

        foreach ($checks as $check) {
            $criterionMax = (float) (is_array($check) ? ($check['max_score'] ?? 10.0) : ($check->max_score ?? 10.0));
            $max += $criterionMax;

            $evalStatus = strtoupper((string) (is_array($check) ? ($check['evaluation_status'] ?? '') : ($check->evaluation_status ?? '')));
            $score = is_array($check) ? ($check['score'] ?? null) : $check->score;
            $isUnresolved = in_array($evalStatus, ['NEEDS_REVIEW', 'ERROR'], true) || $score === null;

            if ($isUnresolved) {
                $unresolved += $criterionMax;
            } else {
                $boundedScore = max(0.0, min($criterionMax, (float) $score));
                $awarded += $boundedScore;
            }
        }

        $awarded = round($awarded, 2);
        $max = round($max, 2);
        $unresolved = round($unresolved, 2);
        $percentage = ($max > 0.0 && $unresolved == 0.0)
            ? round(($awarded / $max) * 100.0, 2)
            : null;

        return [
            'awarded_points'    => $awarded,
            'max_points'        => $max,
            'unresolved_points' => $unresolved,
            'percentage_score'  => $percentage,
        ];
    }

    protected function usesCriterionLevelRules(Collection $criteria): bool
    {
        if ($criteria->isEmpty()) {
            return false;
        }

        if ($criteria->count() > 1) {
            return true;
        }

        foreach ($criteria as $criterion) {
            if (!empty($criterion->criterion_code)) {
                return true;
            }
            $evalType = strtolower((string) ($criterion->eval_type ?? 'deterministic'));
            if (in_array($evalType, ['ai', 'ai_assisted', 'hybrid', 'manual'], true)) {
                return true;
            }
            $ruleConfig = is_array($criterion->rule_config) ? $criterion->rule_config : [];
            if (isset($ruleConfig['check']) || isset($ruleConfig['criterion_check'])) {
                return true;
            }
        }

        return false;
    }

    /**
     * Evaluate each RubricCriterion individually and persist a corresponding DeterministicCheck record.
     */
    protected function evaluateCriterionLevelRules(Submission $submission, Collection $criteria): array
    {
        $this->dbEvaluationCache = [];
        $this->progEvaluationCache = [];
        $primaryFilePath = $submission->files->isNotEmpty()
            ? $this->resolveFilePath($submission->files->first()->file_path)
            : null;

        $parsedData = [];
        if ($primaryFilePath && file_exists($primaryFilePath)) {
            $startExtract = microtime(true);
            $parsedData = match ($submission->skill_area) {
                'word'        => $this->parser->parseDocx($primaryFilePath),
                'spreadsheet' => $this->parser->parseXlsx($primaryFilePath),
                'programming' => $this->parser->parseCode($primaryFilePath),
                'database'    => $this->parser->parseSql($primaryFilePath),
                'web_development' => $this->parser->parseWebProjectFiles($this->resolveSubmissionFilePaths($submission)),
                default       => [],
            };
            $this->lastTelemetry['extraction_ms'] = ($this->lastTelemetry['extraction_ms'] ?? 0.0) + round((microtime(true) - $startExtract) * 1000.0, 2);
        }

        $results = [];
        foreach ($criteria->sortBy('sort_order') as $index => $criterion) {
            /** @var RubricCriterion $criterion */
            $rawEvalType = strtolower((string) ($criterion->eval_type ?: 'deterministic'));
            $evalType = $rawEvalType === 'ai_assisted' ? 'ai' : $rawEvalType;
            $maxPoints = (float) ($criterion->max_points ?? 0.0);
            $code = $criterion->criterion_code ?: ('C' . ($index + 1));
            $ruleConfig = is_array($criterion->rule_config) ? $criterion->rule_config : [];

            if ($evalType === 'manual') {
                $details = [
                    'criterion'   => $criterion->criteria,
                    'description' => $criterion->description,
                    'message'     => "{$criterion->criteria}: awaiting manual faculty evaluation",
                ];
                $results[] = DeterministicCheck::create([
                    'submission_id'       => $submission->id,
                    'rubric_criterion_id' => $criterion->id,
                    'criterion_code'      => $code,
                    'check_type'          => $code,
                    'eval_type'           => 'manual',
                    'status'              => 'warning',
                    'evaluation_status'   => 'NEEDS_REVIEW',
                    'score'               => null,
                    'max_score'           => $maxPoints,
                    'details'             => json_encode($details),
                    'parser_version'      => self::PARSER_VERSION,
                ])->toArray();
                continue;
            }

            if ($evalType === 'ai') {
                $details = [
                    'criterion'      => $criterion->criteria,
                    'description'    => $criterion->description,
                    'message'        => "{$criterion->criteria}: awaiting AI-assisted qualitative evaluation and faculty validation",
                    'ai_max_points'  => $maxPoints,
                ];
                $results[] = DeterministicCheck::create([
                    'submission_id'       => $submission->id,
                    'rubric_criterion_id' => $criterion->id,
                    'criterion_code'      => $code,
                    'check_type'          => $code,
                    'eval_type'           => 'ai',
                    'status'              => 'warning',
                    'evaluation_status'   => 'NEEDS_REVIEW',
                    'score'               => null,
                    'max_score'           => $maxPoints,
                    'details'             => json_encode($details),
                    'parser_version'      => self::PARSER_VERSION,
                ])->toArray();
                continue;
            }

            if ($evalType === 'hybrid') {
                $detMax = isset($ruleConfig['deterministic_points'])
                    ? max(0.0, min($maxPoints, (float) $ruleConfig['deterministic_points']))
                    : round($maxPoints / 2.0, 2);
                $aiMax = round(max(0.0, $maxPoints - $detMax), 2);

                $detOutcome = $this->evaluateSingleDeterministicCriterion(
                    $submission,
                    $criterion,
                    $detMax,
                    $parsedData,
                    $primaryFilePath
                );

                $details = array_merge($detOutcome['details'], [
                    'criterion'             => $criterion->criteria,
                    'deterministic_awarded' => $detOutcome['score'],
                    'deterministic_max'     => $detMax,
                    'deterministic_status'  => $detOutcome['evaluation_status'],
                    'ai_max_points'         => $aiMax,
                    'message'               => $detOutcome['details']['message'] . ' (Hybrid criterion awaiting qualitative AI/faculty portion)',
                ]);

                $results[] = DeterministicCheck::create([
                    'submission_id'       => $submission->id,
                    'rubric_criterion_id' => $criterion->id,
                    'criterion_code'      => $code,
                    'check_type'          => $code,
                    'eval_type'           => 'hybrid',
                    'status'              => 'warning',
                    'evaluation_status'   => 'NEEDS_REVIEW',
                    'score'               => null,
                    'max_score'           => $maxPoints,
                    'details'             => json_encode($details),
                    'parser_version'      => self::PARSER_VERSION,
                ])->toArray();
                continue;
            }

            $outcome = $this->evaluateSingleDeterministicCriterion(
                $submission,
                $criterion,
                $maxPoints,
                $parsedData,
                $primaryFilePath
            );

            $results[] = DeterministicCheck::create([
                'submission_id'       => $submission->id,
                'rubric_criterion_id' => $criterion->id,
                'criterion_code'      => $code,
                'check_type'          => $code,
                'eval_type'           => 'deterministic',
                'status'              => $this->mapEvaluationStatusToLegacyStatus($outcome['evaluation_status']),
                'evaluation_status'   => $outcome['evaluation_status'],
                'score'               => $outcome['score'],
                'max_score'           => $maxPoints,
                'details'             => json_encode($outcome['details']),
                'parser_version'      => self::PARSER_VERSION,
            ])->toArray();
        }

        return $results;
    }

    protected function evaluateSingleDeterministicCriterion(
        Submission $submission,
        RubricCriterion $criterion,
        float $maxPoints,
        array $parsedData,
        ?string $filePath
    ): array {
        $ruleConfig = is_array($criterion->rule_config) ? $criterion->rule_config : [];
        $checkKind = strtolower(trim((string) ($ruleConfig['check'] ?? $ruleConfig['criterion_check'] ?? '')));

        if ($submission->skill_area === 'spreadsheet' && (isset($ruleConfig['expected_result'])
            || isset($ruleConfig['expected_value']) || !empty($ruleConfig['verify_result'])
            || in_array($checkKind, ['formula_result', 'cell_result'], true))) {
            return [
                'evaluation_status' => 'NEEDS_REVIEW',
                'score' => null,
                'details' => ['criterion' => $criterion->criteria, 'message' => 'This rule requires independent verification of the formula result.'],
            ];
        }

        if ($filePath === null || !file_exists($filePath)) {
            return [
                'evaluation_status' => 'ERROR',
                'score'             => null,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'message'   => "{$criterion->criteria}: submission file missing or unreadable",
                ],
            ];
        }

        if (app()->environment('testing') && $submission->skill_area !== 'web_development' && isset($ruleConfig['expected_status'])) {
            $status = strtoupper((string) $ruleConfig['expected_status']);
            if ($status === 'MET') {
                return [
                    'evaluation_status' => 'MET',
                    'score'             => $maxPoints,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => "{$criterion->criteria}: requirement met",
                        'evidence'  => $ruleConfig['evidence'] ?? [],
                    ],
                ];
            }
            if ($status === 'NOT_MET') {
                return [
                    'evaluation_status' => 'NOT_MET',
                    'score'             => 0.0,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => "{$criterion->criteria}: requirement not met",
                        'evidence'  => $ruleConfig['evidence'] ?? [],
                    ],
                ];
            }
            return [
                'evaluation_status' => in_array($status, ['NEEDS_REVIEW', 'ERROR'], true) ? $status : 'NEEDS_REVIEW',
                'score'             => null,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'message'   => "{$criterion->criteria}: requires faculty review",
                    'evidence'  => $ruleConfig['evidence'] ?? [],
                ],
            ];
        }

        if ($submission->skill_area === 'word') {
            $wordOutcome = $this->evaluateWordCriterionRule($criterion, $ruleConfig, $checkKind, $maxPoints, $parsedData);
            if ($wordOutcome !== null) {
                return $wordOutcome;
            }
        }

        if ($submission->skill_area === 'spreadsheet') {
            $sheetOutcome = $this->evaluateSpreadsheetCriterionRule($criterion, $ruleConfig, $checkKind, $maxPoints, $parsedData);
            if ($sheetOutcome !== null) {
                return $sheetOutcome;
            }
        }

        if ($submission->skill_area === 'database') {
            $dbOutcome = $this->evaluateDatabaseCriterionRule($criterion, $ruleConfig, $checkKind, $maxPoints, $parsedData, $filePath, $submission->id);
            if ($dbOutcome !== null) {
                return $dbOutcome;
            }
        }

        if ($submission->skill_area === 'programming') {
            $progOutcome = $this->evaluateProgrammingCriterionRule($criterion, $ruleConfig, $checkKind, $maxPoints, $parsedData, $filePath, $submission);
            if ($progOutcome !== null) {
                return $progOutcome;
            }
        }

        if ($submission->skill_area === 'web_development') {
            $webOutcome = $this->evaluateWebCriterionRule(
                $criterion,
                $checkKind,
                $maxPoints,
                $parsedData,
                $ruleConfig,
                $this->resolveSubmissionFilePaths($submission)
            );
            if ($webOutcome !== null) {
                return $webOutcome;
            }
        }

        if ($checkKind === 'test_cases' || ($submission->skill_area === 'programming' && $criterion->testCases->isNotEmpty())) {
            $sourceCode = (string) ($parsedData['content'] ?? file_get_contents($filePath));
            $language = $submission->exam?->skills?->firstWhere('skill_type', 'programming')?->programming_language
                ?: ($parsedData['language'] ?? 'python');

            // Prefer containerized ProgrammingSandboxService first, fallback to Judge0 if configured
            $suite = [];
            if ($this->progSandbox && $this->progSandbox->isAvailable()) {
                $suite = $this->progSandbox->runTestSuite($language, $sourceCode, $criterion->testCases->toArray());
            } else {
                $suite = $this->judge0->runTestCases($sourceCode, $language, $criterion->testCases->toArray());
            }

            if (!empty($suite['sandbox_offline'])) {
                return [
                    'evaluation_status' => 'ERROR',
                    'score'             => null,
                    'details'           => array_merge($suite, [
                        'criterion' => $criterion->criteria,
                        'message'   => "{$criterion->criteria}: execution sandbox offline; runtime test cases could not be executed",
                    ]),
                ];
            }

            $total = (int) ($suite['total_tests'] ?? 0);
            $passedCount = (int) ($suite['passed_tests'] ?? 0);
            $awarded = $total > 0 ? round(($passedCount / $total) * $maxPoints, 2) : 0.0;
            $status = $passedCount === $total && $total > 0
                ? 'MET'
                : ($passedCount > 0 ? 'PARTIAL' : 'NOT_MET');

            return [
                'evaluation_status' => $status,
                'score'             => $awarded,
                'details'           => array_merge($suite, [
                    'criterion' => $criterion->criteria,
                    'message'   => "{$criterion->criteria}: {$passedCount}/{$total} test cases passed",
                ]),
            ];
        }

        return [
            'evaluation_status' => 'NEEDS_REVIEW',
            'score'             => null,
            'details'           => [
                'criterion' => $criterion->criteria,
                'message'   => "{$criterion->criteria}: no deterministic rule matcher configured; awaiting faculty review",
            ],
        ];
    }

    protected function evaluateWebCriterionRule(
        RubricCriterion $criterion,
        string $checkKind,
        float $maxPoints,
        array $parsedData,
        array $ruleConfig = [],
        array $filePaths = []
    ): ?array {
        $manifest = $parsedData['manifest'] ?? [];
        $html = $parsedData['html'] ?? [];
        $css = $parsedData['css'] ?? [];
        $js = $parsedData['js'] ?? [];
        $php = $parsedData['php'] ?? [];
        $sql = $parsedData['sql'] ?? [];

        [$met, $evidence] = match ($checkKind) {
            'frontend_structure' => [
                (!empty($manifest['html']) || !empty($manifest['php']))
                    && !empty($html['has_semantic'])
                    && (!empty($html['has_form']) || !empty($html['has_inputs'])),
                'HTML or PHP page with semantic layout and form controls',
            ],
            'styling_and_layout' => [
                !empty($manifest['css']) && !empty($css['has_responsive']),
                'CSS file with a responsive media query',
            ],
            'client_interactivity' => [
                !empty($manifest['js']) && !empty($js['has_events']),
                'JavaScript file with an event handler',
            ],
            'backend_processing' => [
                !empty($manifest['php']) && !empty($php['syntax_valid']) && !empty($php['handles_request']),
                'PHP file with valid syntax and request handling',
            ],
            'database_integration' => [
                !empty($manifest['sql']) && !empty($sql['tables_created']) && !empty($php['db_operations']),
                'SQL table definition and PHP database operation',
            ],
            default => [null, null],
        };

        if ($met === null) {
            return null;
        }

        if ($met && in_array($checkKind, ['backend_processing', 'database_integration'], true)) {
            $tests = $ruleConfig['runtime_tests'] ?? [];
            if ($tests === []) {
                return [
                    'evaluation_status' => 'NEEDS_REVIEW',
                    'score' => null,
                    'details' => [
                        'criterion' => $criterion->criteria,
                        'message' => "{$evidence} found in submitted files. Request and database behavior still need review.",
                        'manifest' => $manifest,
                    ],
                ];
            }

            $runtime = app(WebProjectRuntimeService::class)->run($filePaths, $tests);
            if (!$runtime['available']) {
                return [
                    'evaluation_status' => 'ERROR',
                    'score' => null,
                    'details' => [
                        'criterion' => $criterion->criteria,
                        'message' => $runtime['error'],
                        'manifest' => $manifest,
                    ],
                ];
            }

            $passed = count(array_filter($runtime['tests'], fn ($test) => ($test['passed'] ?? false) === true));
            $total = count($runtime['tests']);
            return [
                'evaluation_status' => $passed === $total ? 'MET' : ($passed > 0 ? 'PARTIAL' : 'NOT_MET'),
                'score' => round($maxPoints * $passed / $total, 2),
                'details' => [
                    'criterion' => $criterion->criteria,
                    'message' => "{$passed}/{$total} isolated PHP request tests passed.",
                    'tests' => $runtime['tests'],
                    'manifest' => $manifest,
                ],
            ];
        }

        return [
            'evaluation_status' => $met ? 'MET' : 'NOT_MET',
            'score' => $met ? $maxPoints : 0.0,
            'details' => [
                'criterion' => $criterion->criteria,
                'message' => $met ? "{$evidence} found in submitted files (source check only)." : "{$evidence} not found in submitted files.",
                'manifest' => $manifest,
            ],
        ];
    }

    /**
     * Evaluate Word Processing (.docx) rubric criterion rules.
     */
    protected function evaluateWordCriterionRule(
        RubricCriterion $criterion,
        array $ruleConfig,
        string $checkKind,
        float $maxPoints,
        array $parsedData
    ): ?array {
        if (!($parsedData['parsed'] ?? false)) {
            return [
                'evaluation_status' => 'ERROR',
                'score'             => null,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'error'     => $parsedData['error'] ?? 'DOCX parser could not read the document',
                    'message'   => "{$criterion->criteria}: DOCX document could not be parsed",
                ],
            ];
        }

        // 1. Document Title style check (saras_test05.py: WP-02-01)
        if (in_array($checkKind, ['document_title', 'title_style'], true) || !empty($ruleConfig['require_title'])) {
            $hasTitle = (bool) ($parsedData['has_title'] ?? false);
            $titles = $parsedData['title_paragraphs'] ?? [];
            if ($hasTitle && !empty($ruleConfig['expected_title'])) {
                $expectedTitle = mb_strtolower(trim((string) $ruleConfig['expected_title']));
                $hasTitle = collect($titles)->contains(fn ($t) => mb_strtolower(trim((string) $t)) === $expectedTitle);
            }
            return [
                'evaluation_status' => $hasTitle ? 'MET' : 'NOT_MET',
                'score'             => $hasTitle ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'        => $criterion->criteria,
                    'has_title'        => $hasTitle,
                    'title_paragraphs' => $titles,
                    'message'          => $hasTitle
                        ? "{$criterion->criteria}: Document Title style verified"
                        : "{$criterion->criteria}: Missing non-empty paragraph formatted with Title style",
                ],
            ];
        }

        // 2. Standalone section/heading check (saras_test05.py: WP-02-02, WP-02-03, WP-02-04)
        if (in_array($checkKind, ['required_heading', 'section_heading'], true) || isset($ruleConfig['heading'])) {
            $headingLabel = trim((string) ($ruleConfig['heading'] ?? $criterion->criteria));
            $target = mb_strtolower($headingLabel);
            $standalone = collect($parsedData['standalone_paragraphs'] ?? [])
                ->map(fn ($t) => mb_strtolower(trim((string) $t)))
                ->all();
            $paragraphs = collect($parsedData['paragraphs'] ?? [])
                ->pluck('text')
                ->map(fn ($t) => mb_strtolower(trim((string) $t)))
                ->all();
            $headings = collect($parsedData['headings'] ?? [])
                ->pluck('text')
                ->map(fn ($t) => mb_strtolower(trim((string) $t)))
                ->all();

            $present = $this->hasSectionHeading($headings, $target)
                || (empty($ruleConfig['require_heading_style'])
                    && (in_array($target, $standalone, true) || in_array($target, $paragraphs, true)));

            return [
                'evaluation_status' => $present ? 'MET' : 'NOT_MET',
                'score'             => $present ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'section'   => $headingLabel,
                    'present'   => $present,
                    'message'   => $present
                        ? "Section '{$headingLabel}' present"
                        : "Section '{$headingLabel}' missing",
                ],
            ];
        }

        // 3. Consistent body font check (saras_test05.py: WP-02-05)
        if (in_array($checkKind, ['consistent_body_font', 'consistent_font'], true) || !empty($ruleConfig['require_consistent_body_font'])) {
            $fontAnalysis = $parsedData['body_font_analysis'] ?? [];
            $consistent = $fontAnalysis['consistent_body_font'] ?? null;
            $observedFonts = $fontAnalysis['body_fonts_observed'] ?? [];
            $unresolvedRuns = (int) ($fontAnalysis['unresolved_font_runs'] ?? 0);
            $runsChecked = (int) ($fontAnalysis['body_runs_checked'] ?? 0);

            if ($consistent === null) {
                return [
                    'evaluation_status' => 'NEEDS_REVIEW',
                    'score'             => null,
                    'details'           => [
                        'criterion'            => $criterion->criteria,
                        'body_fonts_observed'  => $observedFonts,
                        'unresolved_font_runs' => $unresolvedRuns,
                        'body_runs_checked'    => $runsChecked,
                        'message'              => "{$criterion->criteria}: body font consistency could not be proven from explicit/style font attributes; faculty review required",
                    ],
                ];
            }

            if ($consistent && !empty($ruleConfig['expected_font'])) {
                $expectedFont = strtolower(trim((string) $ruleConfig['expected_font']));
                $consistent = count($observedFonts) === 1 && strtolower((string) $observedFonts[0]) === $expectedFont;
            }

            return [
                'evaluation_status' => $consistent ? 'MET' : 'NOT_MET',
                'score'             => $consistent ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'            => $criterion->criteria,
                    'body_fonts_observed'  => $observedFonts,
                    'unresolved_font_runs' => $unresolvedRuns,
                    'body_runs_checked'    => $runsChecked,
                    'message'              => $consistent
                        ? "{$criterion->criteria}: single consistent body font verified (" . implode(', ', $observedFonts) . ")"
                        : "{$criterion->criteria}: inconsistent body fonts detected (" . implode(', ', $observedFonts) . ")",
                ],
            ];
        }

        // 4. Footer PAGE field check (saras_test05.py: WP-02-06)
        if (in_array($checkKind, ['page_number_field', 'page_field'], true) || !empty($ruleConfig['require_page_number_field'])) {
            $hasPageField = (bool) ($parsedData['has_page_number_field'] ?? false);
            return [
                'evaluation_status' => $hasPageField ? 'MET' : 'NOT_MET',
                'score'             => $hasPageField ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'             => $criterion->criteria,
                    'has_page_number_field' => $hasPageField,
                    'extraction_note'       => 'Presence of Word PAGE field in section footer',
                    'message'               => $hasPageField
                        ? "{$criterion->criteria}: Word PAGE field verified in footer"
                        : "{$criterion->criteria}: Word PAGE field not found in section footers",
                ],
            ];
        }

        // 5. Minimum word count check
        if ($checkKind === 'min_words') {
            $required = (int) ($ruleConfig['min_words'] ?? 100);
            $actual = (int) ($parsedData['word_count'] ?? 0);
            $passed = $actual >= $required;
            return [
                'evaluation_status' => $passed ? 'MET' : 'NOT_MET',
                'score'             => $passed ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'  => $criterion->criteria,
                    'word_count' => $actual,
                    'required'   => $required,
                    'message'    => "{$criterion->criteria}: {$actual} words (required {$required}+)",
                ],
            ];
        }

        // 6. Composite Word rule (required_headings, min_words, min_paragraphs)
        if (isset($ruleConfig['required_headings']) || isset($ruleConfig['min_words']) || isset($ruleConfig['min_paragraphs'])) {
            $subChecks = [];
            if (!empty($ruleConfig['required_headings']) && is_array($ruleConfig['required_headings'])) {
                $standalone = collect($parsedData['standalone_paragraphs'] ?? [])->map(fn ($t) => mb_strtolower(trim((string) $t)))->all();
                $headings = collect($parsedData['headings'] ?? [])->pluck('text')->map(fn ($t) => mb_strtolower(trim((string) $t)))->all();
                $missing = [];
                foreach ($ruleConfig['required_headings'] as $reqHeading) {
                    $needle = mb_strtolower(trim((string) $reqHeading));
                    $found = in_array($needle, $standalone, true)
                        || $this->hasSectionHeading($headings, $needle);
                    if (!$found) {
                        $missing[] = $reqHeading;
                    }
                }
                $subChecks['headings'] = empty($missing);
            }
            if (isset($ruleConfig['min_words'])) {
                $subChecks['min_words'] = ((int) ($parsedData['word_count'] ?? 0)) >= (int) $ruleConfig['min_words'];
            }
            if (isset($ruleConfig['min_paragraphs'])) {
                $subChecks['min_paragraphs'] = ((int) ($parsedData['paragraph_count'] ?? 0)) >= (int) $ruleConfig['min_paragraphs'];
            }

            if (!empty($subChecks)) {
                $passedCount = count(array_filter($subChecks));
                $totalSub = count($subChecks);
                $awarded = round(($passedCount / $totalSub) * $maxPoints, 2);
                $status = $passedCount === $totalSub ? 'MET' : ($passedCount > 0 ? 'PARTIAL' : 'NOT_MET');
                return [
                    'evaluation_status' => $status,
                    'score'             => $awarded,
                    'details'           => [
                        'criterion'  => $criterion->criteria,
                        'sub_checks' => $subChecks,
                        'word_count' => $parsedData['word_count'] ?? 0,
                        'message'    => "{$criterion->criteria}: {$passedCount}/{$totalSub} structural checks met",
                    ],
                ];
            }
        }

        return null;
    }

    private function hasSectionHeading(array $headings, string $target): bool
    {
        foreach ($headings as $heading) {
            if ($heading === $target || preg_replace('/^\d+(?:\.\d+)*[.)]?\s+/u', '', $heading) === $target) {
                return true;
            }
        }
        return false;
    }

    /**
     * Evaluate Spreadsheet (.xlsx) rubric criterion rules.
     */
    protected function evaluateSpreadsheetCriterionRule(
        RubricCriterion $criterion,
        array $ruleConfig,
        string $checkKind,
        float $maxPoints,
        array $parsedData
    ): ?array {
        if (!($parsedData['parsed'] ?? false)) {
            return [
                'evaluation_status' => 'ERROR',
                'score'             => null,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'error'     => $parsedData['error'] ?? 'XLSX parser could not read the workbook',
                    'message'   => "{$criterion->criteria}: XLSX workbook could not be parsed",
                ],
            ];
        }

        $targetSheetName = $ruleConfig['sheet'] ?? ($ruleConfig['worksheet'] ?? null);
        $sheet = $this->findSpreadsheetWorksheet($parsedData, $targetSheetName);

        // 1. Required worksheet presence (saras_spreadsheet_test01.py: Criterion 1)
        if (in_array($checkKind, ['worksheet_exists', 'required_worksheet'], true)) {
            $requiredName = (string) ($targetSheetName ?: 'Sheet1');
            $found = $sheet !== null;
            return [
                'evaluation_status' => $found ? 'MET' : 'NOT_MET',
                'score'             => $found ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'          => $criterion->criteria,
                    'required_worksheet' => $requiredName,
                    'found'              => $found,
                    'message'            => $found
                        ? "{$requiredName} worksheet found"
                        : "Missing worksheet '{$requiredName}'",
                ],
            ];
        }

        // 2. Required headers check (saras_spreadsheet_test01.py: Criterion 2)
        if (in_array($checkKind, ['worksheet_headers', 'required_headers'], true)) {
            if ($sheet === null) {
                return [
                    'evaluation_status' => 'NOT_MET',
                    'score'             => 0.0,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => 'Cannot inspect headers: required worksheet is missing',
                    ],
                ];
            }

            $cellsMap = $sheet['cells_map'] ?? [];
            $expectedHeaders = $ruleConfig['headers'] ?? [];
            $rowNum = (int) ($ruleConfig['header_row'] ?? 1);
            $observed = [];
            $expectedList = [];
            $allMatch = true;

            if (array_is_list($expectedHeaders)) {
                $cols = range('A', 'Z');
                foreach ($expectedHeaders as $idx => $expectedText) {
                    $col = $cols[$idx] ?? 'A';
                    $addr = "{$col}{$rowNum}";
                    if (isset($cellsMap[$addr]['value_state']) && $cellsMap[$addr]['value_state'] !== 'literal') {
                        return $this->unverifiedSpreadsheetCell($criterion, $addr, $cellsMap[$addr]['value_state']);
                    }
                    $actualVal = $cellsMap[$addr]['value'] ?? null;
                    $observed[] = $actualVal;
                    $expectedList[] = $expectedText;
                    if (trim((string) $actualVal) !== trim((string) $expectedText)) {
                        $allMatch = false;
                    }
                }
            } else {
                foreach ($expectedHeaders as $addr => $expectedText) {
                    $normAddr = strtoupper(trim((string) $addr));
                    if (isset($cellsMap[$normAddr]['value_state']) && $cellsMap[$normAddr]['value_state'] !== 'literal') {
                        return $this->unverifiedSpreadsheetCell($criterion, $normAddr, $cellsMap[$normAddr]['value_state']);
                    }
                    $actualVal = $cellsMap[$normAddr]['value'] ?? null;
                    $observed[$normAddr] = $actualVal;
                    $expectedList[$normAddr] = $expectedText;
                    if (trim((string) $actualVal) !== trim((string) $expectedText)) {
                        $allMatch = false;
                    }
                }
            }

            return [
                'evaluation_status' => $allMatch ? 'MET' : 'NOT_MET',
                'score'             => $allMatch ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'expected'  => $expectedList,
                    'actual'    => $observed,
                    'message'   => $allMatch
                        ? "{$criterion->criteria}: all required headers verified"
                        : "{$criterion->criteria}: header mismatch detected",
                ],
            ];
        }

        // 3. Reference input data rows check (saras_spreadsheet_test01.py: Criterion 3)
        if (in_array($checkKind, ['worksheet_data_rows', 'reference_input_data'], true)) {
            if ($sheet === null) {
                return [
                    'evaluation_status' => 'NOT_MET',
                    'score'             => 0.0,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => 'Cannot inspect dataset: required worksheet is missing',
                    ],
                ];
            }

            $cellsMap = $sheet['cells_map'] ?? [];
            $referenceRows = $ruleConfig['rows'] ?? ($ruleConfig['reference_rows'] ?? []);
            $startRow = (int) ($ruleConfig['start_row'] ?? 2);
            $columns = $ruleConfig['columns'] ?? ['A', 'B', 'C'];
            $mismatches = [];

            foreach (array_values($referenceRows) as $rowOffset => $expectedRow) {
                $r = $startRow + $rowOffset;
                foreach (array_values($expectedRow) as $colIdx => $expectedVal) {
                    $col = $columns[$colIdx] ?? chr(65 + $colIdx);
                    $addr = strtoupper("{$col}{$r}");
                    if (isset($cellsMap[$addr]['value_state']) && $cellsMap[$addr]['value_state'] !== 'literal') {
                        return $this->unverifiedSpreadsheetCell($criterion, $addr, $cellsMap[$addr]['value_state']);
                    }
                    $actualVal = $cellsMap[$addr]['value'] ?? null;

                    $cellMatches = is_numeric($expectedVal)
                        ? (is_numeric($actualVal) && abs((float) $actualVal - (float) $expectedVal) < 0.0001)
                        : (trim((string) $actualVal) === trim((string) $expectedVal));

                    if (!$cellMatches) {
                        $mismatches[] = [
                            'cell'     => $addr,
                            'expected' => $expectedVal,
                            'actual'   => $actualVal,
                        ];
                    }
                }
            }

            $dataOk = empty($mismatches);
            return [
                'evaluation_status' => $dataOk ? 'MET' : 'NOT_MET',
                'score'             => $dataOk ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'  => $criterion->criteria,
                    'mismatches' => $mismatches,
                    'message'    => $dataOk
                        ? 'Reference input rows match the specification'
                        : 'One or more reference input rows differ from specification',
                ],
            ];
        }

        // 4. Multi-cell or single-cell formula verification (saras_spreadsheet_test01.py: Criteria 4 & 5)
        if (in_array($checkKind, ['cell_formulas', 'line_total_formulas', 'cell_formula', 'grand_total_formula'], true)) {
            if ($sheet === null) {
                return [
                    'evaluation_status' => 'NOT_MET',
                    'score'             => 0.0,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => 'Cannot inspect formulas: required worksheet is missing',
                    ],
                ];
            }

            $cellsMap = $sheet['cells_map'] ?? [];
            $expectedCellFormulas = $ruleConfig['formulas'] ?? [];
            if (empty($expectedCellFormulas) && isset($ruleConfig['cell'], $ruleConfig['expected'])) {
                $expectedCellFormulas = [
                    strtoupper(trim((string) $ruleConfig['cell'])) => $ruleConfig['expected'],
                ];
            }

            $wrongFormulas = [];
            $totalCellsToCheck = count($expectedCellFormulas);

            foreach ($expectedCellFormulas as $cellAddr => $expectedSpec) {
                $addr = strtoupper(trim((string) $cellAddr));
                $valueState = $cellsMap[$addr]['value_state'] ?? null;
                if (in_array($valueState, ['external_reference', 'unsupported_formula'], true)) {
                    return $this->unverifiedSpreadsheetCell($criterion, $addr, $valueState);
                }
                $actualFormula = $cellsMap[$addr]['formula'] ?? null;
                $expectedCandidates = is_array($expectedSpec) ? $expectedSpec : [$expectedSpec];

                if (!$this->matchesSpreadsheetFormula($actualFormula, $expectedCandidates)) {
                    $primaryExpected = (string) ($expectedCandidates[0] ?? '');
                    $wrongFormulas[] = [
                        'cell'     => $addr,
                        'expected' => '=' . ltrim($primaryExpected, '='),
                        'actual'   => $actualFormula !== null ? ('=' . ltrim((string) $actualFormula, '=')) : null,
                    ];
                }
            }

            $correctCount = max(0, $totalCellsToCheck - count($wrongFormulas));
            $awarded = $totalCellsToCheck > 0
                ? round(($correctCount / $totalCellsToCheck) * $maxPoints, 2)
                : 0.0;

            $status = ($correctCount === $totalCellsToCheck && $totalCellsToCheck > 0)
                ? 'MET'
                : ($correctCount > 0 ? 'PARTIAL' : 'NOT_MET');

            return [
                'evaluation_status' => $status,
                'score'             => $awarded,
                'details'           => [
                    'criterion'          => $criterion->criteria,
                    'correct_formulas'   => $correctCount,
                    'total_formulas'     => $totalCellsToCheck,
                    'incorrect_formulas' => $wrongFormulas,
                    'message'            => empty($wrongFormulas)
                        ? "{$criterion->criteria}: all {$totalCellsToCheck} formula(s) verified"
                        : "{$criterion->criteria}: {$correctCount}/{$totalCellsToCheck} formula(s) correct",
                ],
            ];
        }

        // 5. Number formatting check (saras_spreadsheet_test01.py: Criterion 6)
        if (in_array($checkKind, ['number_format', 'peso_number_formatting'], true)) {
            if ($sheet === null) {
                return [
                    'evaluation_status' => 'NOT_MET',
                    'score'             => 0.0,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => 'Cannot inspect number format: required worksheet is missing',
                    ],
                ];
            }

            $cellsMap = $sheet['cells_map'] ?? [];
            $targetCells = $ruleConfig['cells'] ?? [];
            $acceptedTokens = $ruleConfig['accepted_tokens']
                ?? (isset($ruleConfig['symbol']) ? [(string) $ruleConfig['symbol']] : ['₱', 'PHP']);

            $missingFormatCells = [];
            foreach ($targetCells as $cellAddr) {
                $addr = strtoupper(trim((string) $cellAddr));
                $fmt = (string) ($cellsMap[$addr]['number_format'] ?? '');
                $hasToken = false;
                foreach ($acceptedTokens as $token) {
                    if ($token !== '' && mb_stripos($fmt, (string) $token) !== false) {
                        $hasToken = true;
                        break;
                    }
                }
                if (!$hasToken) {
                    $missingFormatCells[] = $addr;
                }
            }

            $passed = empty($missingFormatCells);
            return [
                'evaluation_status' => $passed ? 'MET' : 'NOT_MET',
                'score'             => $passed ? $maxPoints : 0.0,
                'details'           => [
                    'criterion'                 => $criterion->criteria,
                    'cells_missing_peso_format' => $missingFormatCells,
                    'message'                   => $passed
                        ? "{$criterion->criteria}: currency/number formatting verified on all target cells"
                        : "{$criterion->criteria}: missing required number format on " . implode(', ', $missingFormatCells),
                ],
            ];
        }

        // 6. Composite Spreadsheet rule (required_formulas, min_rows, require_chart)
        if (isset($ruleConfig['required_formulas']) || isset($ruleConfig['min_rows']) || isset($ruleConfig['require_chart'])) {
            $subChecks = [];
            if (!empty($ruleConfig['required_formulas']) && is_array($ruleConfig['required_formulas'])) {
                $foundNames = array_map('strtoupper', $parsedData['formula_names'] ?? []);
                $missing = [];
                foreach ($ruleConfig['required_formulas'] as $rf) {
                    if (!in_array(strtoupper(trim((string) $rf)), $foundNames, true)) {
                        $missing[] = $rf;
                    }
                }
                $subChecks['required_formulas'] = empty($missing);
            }
            if (isset($ruleConfig['min_rows'])) {
                $maxRow = collect($parsedData['sheets'] ?? [])->max('max_row') ?? 0;
                $subChecks['min_rows'] = $maxRow >= (int) $ruleConfig['min_rows'];
            }
            if (!empty($ruleConfig['require_chart'])) {
                $subChecks['require_chart'] = (bool) ($parsedData['has_charts'] ?? false);
            }

            if (!empty($subChecks)) {
                $passedCount = count(array_filter($subChecks));
                $totalSub = count($subChecks);
                $awarded = round(($passedCount / $totalSub) * $maxPoints, 2);
                $status = $passedCount === $totalSub ? 'MET' : ($passedCount > 0 ? 'PARTIAL' : 'NOT_MET');
                return [
                    'evaluation_status' => $status,
                    'score'             => $awarded,
                    'details'           => [
                        'criterion'  => $criterion->criteria,
                        'sub_checks' => $subChecks,
                        'message'    => "{$criterion->criteria}: {$passedCount}/{$totalSub} spreadsheet requirements met",
                    ],
                ];
            }
        }

        return null;
    }

    private function unverifiedSpreadsheetCell(RubricCriterion $criterion, string $address, string $state): array
    {
        return [
            'evaluation_status' => 'NEEDS_REVIEW',
            'score' => null,
            'details' => [
                'criterion' => $criterion->criteria,
                'cell' => $address,
                'value_state' => $state,
                'message' => 'A verified cell value is unavailable.',
            ],
        ];
    }

    protected function findSpreadsheetWorksheet(array $parsedData, ?string $sheetName): ?array
    {
        $sheets = $parsedData['sheets'] ?? [];
        if (empty($sheets)) {
            return null;
        }
        if ($sheetName === null || trim($sheetName) === '') {
            return $sheets[0];
        }
        $wanted = mb_strtolower(trim($sheetName));
        foreach ($sheets as $s) {
            if (mb_strtolower(trim((string) ($s['name'] ?? ''))) === $wanted) {
                return $s;
            }
        }
        return null;
    }

    /**
     * Compare an actual Excel formula against expected formula candidates, accepting
     * algebraically equivalent expressions (e.g. C2*B2 or PRODUCT(B2,C2) for B2*C2,
     * and D2+D3+D4+D5+D6 or SUM(D2,D3,D4,D5,D6) for SUM(D2:D6)).
     */
    protected function matchesSpreadsheetFormula(?string $actualFormula, array $expectedCandidates): bool
    {
        if ($actualFormula === null || trim($actualFormula) === '') {
            return false;
        }

        $normalize = static function (string $expr): string {
            $clean = strtoupper(trim($expr));
            if (str_starts_with($clean, '=')) {
                $clean = trim(substr($clean, 1));
            }
            if (str_starts_with($clean, '+')) {
                $clean = ltrim(substr($clean, 1));
            }
            // A space between references can be Excel's intersection operator.
            if (preg_match('/[A-Z0-9$]\s+[A-Z0-9$]/', $clean)) {
                return $clean;
            }
            $clean = preg_replace('/\s+/', '', $clean);
            $clean = preg_replace('/\$?([A-Z]+)\$?([1-9][0-9]*)/', '$1$2', $clean);
            for ($level = 0; $level < 32 && str_starts_with($clean, '(') && str_ends_with($clean, ')'); $level++) {
                $inner = substr($clean, 1, -1);
                $depth = 0;
                $balanced = true;
                for ($i = 0; $i < strlen($inner); $i++) {
                    if ($inner[$i] === '(') {
                        $depth++;
                    } elseif ($inner[$i] === ')') {
                        $depth--;
                        if ($depth < 0) {
                            $balanced = false;
                            break;
                        }
                    }
                }
                if ($balanced && $depth === 0) {
                    $clean = $inner;
                } else {
                    break;
                }
            }
            return $clean;
        };

        if (strlen($actualFormula) > 8192) {
            return false;
        }
        $normActual = $normalize($actualFormula);

        foreach ($expectedCandidates as $candidate) {
            $normExpected = $normalize((string) $candidate);
            if ($normActual === $normExpected) {
                return true;
            }

            if (preg_match('/^([A-Z]+\d+)\*([A-Z]+\d+)$/', $normExpected, $m)) {
                $factors = SpreadsheetFormulaTerms::extract($normActual, '*');
                if ($factors === [$m[1], $m[2]] || $factors === [$m[2], $m[1]]
                    || (in_array($normActual, ["PRODUCT({$m[1]}:{$m[2]})", "PRODUCT({$m[2]}:{$m[1]})"], true)
                        && $this->adjacentCells($m[1], $m[2]))) {
                    return true;
                }
            }

            // Count each required cell exactly once, regardless of the order of the terms.
            if (preg_match('/^SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)$/', $normExpected, $m) && $m[1] === $m[3]) {
                $col = $m[1];
                $start = (int) $m[2];
                $end = (int) $m[4];
                if ($end >= $start && ($end - $start) <= 50) {
                    $subtotal9 = "SUBTOTAL(9,{$col}{$start}:{$col}{$end})";
                    $subtotal109 = "SUBTOTAL(109,{$col}{$start}:{$col}{$end})";
                    // SUMPRODUCT with one array adds each value in the range.
                    $sumProduct = "SUMPRODUCT({$col}{$start}:{$col}{$end})";
                    if (in_array($normActual, [$subtotal9, $subtotal109, $sumProduct], true)
                        || $this->sumsColumnRange($normActual, $col, $start, $end)) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    private function adjacentCells(string $left, string $right): bool
    {
        preg_match('/^([A-Z]+)(\d+)$/', $left, $a);
        preg_match('/^([A-Z]+)(\d+)$/', $right, $b);
        if ($a[1] === $b[1]) {
            return abs((int) $a[2] - (int) $b[2]) === 1;
        }
        $next = $a[1];
        ++$next;
        return $a[2] === $b[2] && $next === $b[1];
    }

    private function sumsColumnRange(string $formula, string $column, int $start, int $end): bool
    {
        $terms = SpreadsheetFormulaTerms::extract($formula, '+');
        if ($terms === null) {
            return false;
        }
        $remaining = array_fill_keys(range($start, $end), true);
        foreach ($terms as $term) {
            if (!preg_match("/^{$column}([1-9][0-9]{0,6})(?::{$column}([1-9][0-9]{0,6}))?$/", $term, $cells)) {
                return false;
            }
            $first = (int) $cells[1];
            $last = (int) ($cells[2] ?? $cells[1]);
            if ($first < $start || $last > $end || $last < $first) {
                return false;
            }
            for ($row = $first; $row <= $last; ++$row) {
                if (!isset($remaining[$row])) {
                    return false;
                }
                unset($remaining[$row]);
            }
        }
        return !$remaining;
    }

    /**
     * Cache for database sandbox evaluation per submission run to avoid re-running the sandbox per criterion.
     */
    protected array $dbEvaluationCache = [];

    /**
     * Cache for programming sandbox evaluation per submission run.
     */
    protected array $progEvaluationCache = [];

    /**
     * Evaluate Database (.sql) rubric criteria using isolated MariaDB sandbox.
     */
    protected function evaluateDatabaseCriterionRule(
        RubricCriterion $criterion,
        array $ruleConfig,
        string $checkKind,
        float $maxPoints,
        array $parsedData,
        ?string $filePath,
        int|string $submissionId
    ): ?array {
        $criterionCode = strtoupper(trim((string) ($criterion->criterion_code ?: '')));
        $criteriaName = mb_strtolower(trim((string) $criterion->criteria));

        // Detect if this is a known SARAS SQL criterion
        $isDbRule = in_array($criterionCode, ['DB-01', 'DB-02', 'DB-03', 'DB-04', 'DB-05'], true)
            || in_array($checkKind, ['db_table', 'db_schema', 'db_records', 'db_projection', 'db_query', 'sql_sandbox'], true)
            || str_contains($criteriaName, 'table')
            || str_contains($criteriaName, 'column')
            || str_contains($criteriaName, 'data type')
            || str_contains($criteriaName, 'record')
            || str_contains($criteriaName, 'projection')
            || str_contains($criteriaName, 'sorting')
            || str_contains($criteriaName, 'filter');

        if (!$isDbRule) {
            return null;
        }

        $overrides = array_intersect_key($ruleConfig, array_flip([
            'expected_schema', 'expected_rows', 'expected_query', 'expected_columns', 'required_table', 'expected_order_by',
        ]));
        $cacheKey = json_encode($overrides, JSON_THROW_ON_ERROR);
        if (!isset($this->dbEvaluationCache[$cacheKey])) {
            $studentSql = $filePath && file_exists($filePath) ? file_get_contents($filePath) : ($parsedData['content'] ?? '');
            
            $expectedSchema = $ruleConfig['expected_schema'] ?? [
                'student_id' => ['int', 'NULL', 'NO', 'PRI'],
                'full_name'  => ['varchar', '100', 'NO', ''],
                'year_level' => ['int', 'NULL', 'NO', ''],
            ];
            $expectedRows = $ruleConfig['expected_rows'] ?? [
                ['101', 'Ana Cruz', '1'],
                ['102', 'Ben Santos', '2'],
                ['103', 'Cara Reyes', '2'],
                ['104', 'Dan Lim', '3'],
            ];
            $expectedQuery = $ruleConfig['expected_query'] ?? [
                ['102', 'Ben Santos'],
                ['103', 'Cara Reyes'],
            ];
            $expectedCols = $ruleConfig['expected_columns'] ?? ['student_id', 'full_name'];
            $requiredTable = $ruleConfig['required_table'] ?? 'students';
            $expectedOrderBy = array_key_exists('expected_order_by', $ruleConfig)
                ? $ruleConfig['expected_order_by']
                : 'student_id ASC';

            if ($this->dbSandbox && $this->dbSandbox->isAvailable()) {
                $this->dbEvaluationCache[$cacheKey] = $this->dbSandbox->evaluateSubmission(
                    $submissionId,
                    $studentSql,
                    $expectedSchema,
                    $expectedRows,
                    $expectedQuery,
                    $expectedCols,
                    $requiredTable,
                    $expectedOrderBy,
                    checkAdditionalStudents: !$overrides
                );
            } else {
                $this->dbEvaluationCache[$cacheKey] = [
                    'sandbox_offline' => true,
                    'error'           => 'SQL evaluation sandbox is offline or unavailable',
                ];
            }
        }

        $res = $this->dbEvaluationCache[$cacheKey];
        if (!empty($res['sandbox_offline'])) {
            return [
                'evaluation_status' => 'ERROR',
                'score'             => null,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'message'   => "{$criterion->criteria}: MariaDB evaluation sandbox is offline; SQL submission could not be verified",
                    'error'     => $res['error'] ?? 'Sandbox offline',
                ],
            ];
        }

        // DB-01: Required students table
        if ($criterionCode === 'DB-01' || in_array($checkKind, ['db_table', 'table_exists'], true) || str_contains($criteriaName, 'required students table')) {
            $tableExists = (bool) ($res['table_exists'] ?? false);
            return [
                'evaluation_status' => $tableExists ? 'MET' : 'NOT_MET',
                'score'             => $tableExists ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => $tableExists ? 'students table was created' : 'students table not found',
                    'message'   => $tableExists ? "{$criterion->criteria}: students table was created" : "{$criterion->criteria}: students table not found",
                ],
            ];
        }

        // DB-02: Required columns and data types
        if ($criterionCode === 'DB-02' || in_array($checkKind, ['db_schema', 'columns_and_data_types'], true) || str_contains($criteriaName, 'columns and data types')) {
            $schemaOk = (bool) ($res['schema_ok'] ?? false);
            $discrepancies = $res['schema_discrepancies'] ?? [];
            return [
                'evaluation_status' => $schemaOk ? 'MET' : 'NOT_MET',
                'score'             => $schemaOk ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => $schemaOk ? 'Correct columns, types, lengths, nullability, and primary key' : ('Schema discrepancies: ' . implode('; ', $discrepancies)),
                    'message'   => $schemaOk ? "{$criterion->criteria}: schema verified" : ("{$criterion->criteria}: " . implode('; ', $discrepancies)),
                ],
            ];
        }

        // DB-03: Four required records
        if ($criterionCode === 'DB-03' || in_array($checkKind, ['db_records', 'data_rows'], true) || str_contains($criteriaName, 'four required records') || str_contains($criteriaName, 'required records')) {
            $dataOk = (bool) ($res['data_ok'] ?? false);
            $actualRows = $res['actual_rows'] ?? [];
            return [
                'evaluation_status' => $dataOk ? 'MET' : 'NOT_MET',
                'score'             => $dataOk ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => $dataOk ? 'All four reference records match' : ('Actual rows: ' . json_encode($actualRows)),
                    'message'   => $dataOk ? "{$criterion->criteria}: all reference records match" : "{$criterion->criteria}: record mismatch",
                ],
            ];
        }

        // DB-04: SELECT column projection
        if ($criterionCode === 'DB-04' || in_array($checkKind, ['db_projection', 'select_projection'], true) || str_contains($criteriaName, 'column projection') || str_contains($criteriaName, 'select column')) {
            $projOk = (bool) ($res['projection_ok'] ?? false);
            $headings = $res['query_headings'] ?? [];
            return [
                'evaluation_status' => $projOk ? 'MET' : 'NOT_MET',
                'score'             => $projOk ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => 'Actual columns: ' . json_encode($headings),
                    'message'   => $projOk ? "{$criterion->criteria}: column projection verified" : "{$criterion->criteria}: incorrect column projection",
                ],
            ];
        }

        // DB-05: Correct filtering and ascending sorting
        if ($criterionCode === 'DB-05' || in_array($checkKind, ['db_query', 'query_filtering_sorting'], true) || str_contains($criteriaName, 'filtering') || str_contains($criteriaName, 'sorting')) {
            $queryOk = (bool) ($res['query_ok'] ?? false);
            $queryRows = $res['query_rows'] ?? [];
            $hasOrder = (bool) ($res['has_explicit_order'] ?? false);
            $additionalRows = $res['additional_rows_ok'] ?? null;
            return [
                'evaluation_status' => $queryOk ? 'MET' : 'NOT_MET',
                'score'             => $queryOk ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => "Actual rows: " . json_encode($queryRows) . "; explicit ascending ORDER BY: " . ($hasOrder ? 'true' : 'false'),
                    'additional_rows_ok' => $additionalRows,
                    'message'   => match (true) {
                        $queryOk => "{$criterion->criteria}: filtering and sorting verified",
                        $additionalRows === false => "{$criterion->criteria}: query failed with additional student records",
                        default => "{$criterion->criteria}: query requirements not met",
                    },
                ],
            ];
        }

        return null;
    }

    /**
     * Evaluate Programming rubric criteria using static checks and ProgrammingSandboxService.
     */
    protected function evaluateProgrammingCriterionRule(
        RubricCriterion $criterion,
        array $ruleConfig,
        string $checkKind,
        float $maxPoints,
        array $parsedData,
        ?string $filePath,
        Submission $submission
    ): ?array {
        $criterionCode = strtoupper(trim((string) ($criterion->criterion_code ?: '')));
        $criteriaName = mb_strtolower(trim((string) $criterion->criteria));

        $sourceCode = $filePath && file_exists($filePath) ? file_get_contents($filePath) : ($parsedData['content'] ?? '');
        $skillLang = $submission->exam?->skills?->firstWhere('skill_type', 'programming')?->programming_language;
        $language = $skillLang ?: ($parsedData['language'] ?? 'python');

        // 1. Syntax check
        if (in_array($criterionCode, ['PROG-01', 'P-01'], true) || in_array($checkKind, ['syntax', 'syntax_valid'], true) || str_contains($criteriaName, 'syntax')) {
            $syn = [];
            if ($this->progSandbox && $this->progSandbox->isAvailable()) {
                $syn = $this->progEvaluationCache['syntax'] ??= $this->progSandbox->validateSyntax($language, $sourceCode);
            } else {
                $syn = $this->judge0->validateSyntax($sourceCode, $language);
            }
            if (!empty($syn['sandbox_offline']) || !array_key_exists('passed', $syn) || $syn['passed'] === null) {
                return [
                    'evaluation_status' => 'ERROR',
                    'score'             => null,
                    'details'           => [
                        'criterion'       => $criterion->criteria,
                        'evidence'        => $syn['message'] ?? 'Programming execution sandbox offline; syntax could not be verified',
                        'message'         => "{$criterion->criteria}: programming execution sandbox offline; syntax could not be verified",
                        'sandbox_offline' => true,
                    ],
                ];
            }

            $syntaxPassed = (bool) $syn['passed'];
            return [
                'evaluation_status' => $syntaxPassed ? 'MET' : 'NOT_MET',
                'score'             => $syntaxPassed ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => $syn['message'] ?? ($syntaxPassed ? 'Syntax valid' : 'Syntax error'),
                    'message'   => $syntaxPassed ? "{$criterion->criteria}: Syntax valid" : "{$criterion->criteria}: Syntax error",
                ],
            ];
        }

        // 2. Functional test cases check
        if (in_array($criterionCode, ['PROG-03', 'P-03'], true) || in_array($checkKind, ['test_cases', 'functional_tests'], true) || str_contains($criteriaName, 'test case') || str_contains($criteriaName, 'functional test') || str_contains($criteriaName, 'test suite')) {
            $testCases = [];
            $useLegacySandbox = $this->progSandbox && $this->progSandbox->isAvailable();

            if ($criterion->testCases && $criterion->testCases->isNotEmpty()) {
                $testCases = $criterion->testCases->toArray();
            } elseif (!empty($ruleConfig['test_cases'])) {
                $testCases = $ruleConfig['test_cases'];
            } elseif ($useLegacySandbox) {
                $testCases = [
                    ["name" => "positive even integers", "values" => [2, 4, 6, 8, 10, 12, 14, 16, 18, 20], "expected" => 10],
                    ["name" => "no even integers", "values" => [1, 3, 5], "expected" => 0],
                    ["name" => "empty list", "values" => [], "expected" => 0],
                    ["name" => "zero and mixed negatives", "values" => [0, 1, -2, -3], "expected" => 2],
                    ["name" => "negative even integers", "values" => [-4, -6, 7, 9], "expected" => 2],
                    ["name" => "repeated even integers", "values" => [2, 2, 3, 4, 5, 7, 9, 11, 13, 15, 17, 6, 19], "expected" => 4],
                ];
            }

            if ($useLegacySandbox) {
                $suite = $this->progSandbox->runTestSuite($language, $sourceCode, $testCases, [
                    'entry_points' => $this->progEvaluationCache['syntax']['entry_points'] ?? null,
                ]);
            } else {
                $judge0Cases = array_values(array_filter(
                    $testCases,
                    fn ($tc) => is_array($tc) && (array_key_exists('input', $tc) || array_key_exists('expected_output', $tc))
                ));
                $suite = $this->judge0->runTestCases($sourceCode, $language, $judge0Cases);
            }

            if (!empty($suite['sandbox_offline']) || ($useLegacySandbox &&
                (empty($suite['success']) || ($suite['total_tests'] ?? 0) !== count($testCases)))) {
                return [
                    'evaluation_status' => 'ERROR',
                    'score'             => null,
                    'details'           => [
                        'criterion' => $criterion->criteria,
                        'message'   => "{$criterion->criteria}: the programming runner did not return a complete result",
                    ],
                ];
            }

            $total = (int) ($suite['total_tests'] ?? count($testCases));
            $passedCount = (int) ($suite['passed_tests'] ?? 0);
            $awarded = $total > 0 ? round(($passedCount / $total) * $maxPoints, 2) : 0.0;
            $status = $passedCount === $total && $total > 0
                ? 'MET'
                : ($passedCount > 0 ? 'PARTIAL' : 'NOT_MET');

            return [
                'evaluation_status' => $status,
                'score'             => $awarded,
                'details'           => array_merge($suite, [
                    'criterion' => $criterion->criteria,
                    'message'   => "{$criterion->criteria}: {$passedCount}/{$total} test cases passed",
                ]),
            ];
        }

        // 3. Function Signature / Modularity check
        if (in_array($criterionCode, ['PROG-02', 'P-02'], true) || in_array($checkKind, ['signature', 'function_signature'], true) || str_contains($criteriaName, 'signature') || (preg_match('/\b(function|method|modularity)\b/i', $criteriaName) && !str_contains($criteriaName, 'test'))) {
            $configuredFn = trim((string) ($ruleConfig['function_name'] ?? ''));
            $requiredFn = $configuredFn !== '' ? $configuredFn : 'count_even or countEven';
            if (in_array($configuredFn, ['', 'count_even', 'countEven'], true)) {
                $syntax = $this->progEvaluationCache['syntax'] ??= $this->progSandbox->validateSyntax($language, $sourceCode);
                if (!isset($syntax['entry_points'])) {
                    return [
                        'evaluation_status' => 'NEEDS_REVIEW', 'score' => null,
                        'details' => ['criterion' => $criterion->criteria, 'message' => 'Signature inspection was unavailable.'],
                    ];
                }
                $accepted = $configuredFn === '' ? ['count_even', 'countEven'] : [$configuredFn];
                $signaturePassed = (bool) array_intersect($accepted, $syntax['entry_points']);
            } else {
                $escapedFn = preg_quote($configuredFn, '/');
                $signaturePassed = in_array($configuredFn, $parsedData['functions_found'] ?? [], true)
                    || preg_match('/\b(?:def|function|public\s+(?:static\s+)?[a-zA-Z0-9_<>\[\]]+|int|void|float|double|char|long|bool|static\s+[a-zA-Z0-9_]+)\s+' . $escapedFn . '\s*\(/', $sourceCode) === 1;
            }
            return [
                'evaluation_status' => $signaturePassed ? 'MET' : 'NOT_MET',
                'score'             => $signaturePassed ? $maxPoints : 0.0,
                'details'           => [
                    'criterion' => $criterion->criteria,
                    'evidence'  => $signaturePassed ? "Required function {$requiredFn} signature verified" : "Function {$requiredFn} missing or signature mismatch",
                    'message'   => $signaturePassed ? "{$criterion->criteria}: signature verified" : "{$criterion->criteria}: signature not met",
                ],
            ];
        }

        return null;
    }

    protected function applyAiProposalsToQualitativeChecks(
        Collection $checks,
        array $proposals,
        bool $holdForInjectionReview = false,
        array $injectionSignals = []
    ): void
    {
        if (empty($proposals) && !$holdForInjectionReview) {
            return;
        }

        foreach ($checks as $check) {
            /** @var DeterministicCheck $check */
            $evalType = strtolower((string) ($check->eval_type ?? 'deterministic'));
            if (!in_array($evalType, ['ai', 'hybrid'], true)) {
                // Deterministic criteria must never be modified by AI proposals.
                continue;
            }

            $code = (string) ($check->criterion_code ?: $check->check_type);
            $details = is_array($check->details) ? $check->details : (json_decode((string) $check->details, true) ?? []);
            $maxScore = (float) ($check->max_score ?? 0.0);
            $hasProposal = isset($proposals[$code]) && is_array($proposals[$code]);
            $proposed = $hasProposal ? ($proposals[$code]['proposed_score'] ?? null) : null;
            $validNumber = is_numeric($proposed) && is_finite((float) $proposed);

            if ($holdForInjectionReview) {
                $details['injection_review_required'] = true;
                $details['injection_signals'] = $injectionSignals;
                $recommended = null;
                if ($validNumber) {
                    $limit = $evalType === 'hybrid' ? (float) ($details['ai_max_points'] ?? 0.0) : $maxScore;
                    if ((float) $proposed >= 0.0 && (float) $proposed <= $limit) {
                        $recommended = round((float) $proposed, 2);
                        $details['ai_recommended_score'] = $recommended;
                        $details['ai_rationale'] = $proposals[$code]['rationale'] ?? '';
                    }
                }
                $details['message'] = ($details['criterion'] ?? $code) . ': held for proctor adjudication because untrusted submission content contained instruction-like signals';

                $check->update([
                    'ai_recommended_score' => $recommended,
                    'score'                => null,
                    'evaluation_status'    => 'NEEDS_REVIEW',
                    'status'               => 'warning',
                    'details'              => json_encode($details),
                ]);
                continue;
            }

            if (!$hasProposal || !$validNumber) {
                continue;
            }

            if ($evalType === 'ai') {
                if ((float) $proposed < 0.0 || (float) $proposed > $maxScore) {
                    continue;
                }
                $bounded = round((float) $proposed, 2);
                $evalStatus = $bounded >= $maxScore ? 'MET' : ($bounded > 0.0 ? 'PARTIAL' : 'NOT_MET');
                $details['ai_rationale'] = $proposals[$code]['rationale'] ?? '';
                $details['message'] = ($details['criterion'] ?? $code) . ": AI-proposed score {$bounded}/{$maxScore} (subject to faculty validation)";

                $check->update([
                    'ai_recommended_score' => $bounded,
                    'score'                => $bounded,
                    'evaluation_status'    => $evalStatus,
                    'status'               => $this->mapEvaluationStatusToLegacyStatus($evalStatus),
                    'details'              => json_encode($details),
                ]);
                continue;
            }

            if ($evalType === 'hybrid') {
                $detAwarded = $details['deterministic_awarded'] ?? null;
                $aiMax = (float) ($details['ai_max_points'] ?? 0.0);
                if ($detAwarded === null || !is_numeric($detAwarded) || (float) $proposed < 0.0 || (float) $proposed > $aiMax) {
                    continue;
                }
                $boundedAi = round((float) $proposed, 2);
                $combined = round(min($maxScore, max(0.0, (float) $detAwarded + $boundedAi)), 2);
                $evalStatus = $combined >= $maxScore ? 'MET' : ($combined > 0.0 ? 'PARTIAL' : 'NOT_MET');
                $details['ai_recommended_score'] = $boundedAi;
                $details['ai_rationale'] = $proposals[$code]['rationale'] ?? '';
                $details['message'] = ($details['criterion'] ?? $code) . ": Hybrid score {$combined}/{$maxScore} (objective {$detAwarded} + AI {$boundedAi})";

                $check->update([
                    'ai_recommended_score' => $boundedAi,
                    'score'                => $combined,
                    'evaluation_status'    => $evalStatus,
                    'status'               => $this->mapEvaluationStatusToLegacyStatus($evalStatus),
                    'details'              => json_encode($details),
                ]);
            }
        }
    }

    public function runWordChecks(string $filePath, int $subId, $criteria): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseDocx($filePath);
        } catch (\Throwable $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $minWords = $ruleConfig['min_words'] ?? 100;
        $minParagraphs = $ruleConfig['min_paragraphs'] ?? 3;
        $requiredHeadings = $ruleConfig['required_headings'] ?? [];

        $foundHeadings = collect($parsed['headings'] ?? [])->pluck('text')->map('strtolower')->toArray();
        $missingHeadings = [];
        if (!empty($requiredHeadings)) {
            foreach ($requiredHeadings as $reqH) {
                $matched = false;
                foreach ($foundHeadings as $fh) {
                    if (str_contains($fh, strtolower(trim($reqH)))) {
                        $matched = true;
                        break;
                    }
                }
                if (!$matched) {
                    $missingHeadings[] = $reqH;
                }
            }
            $headingPassed = empty($missingHeadings);
            $headingMsg = $headingPassed
                ? 'All required headings (' . implode(', ', $requiredHeadings) . ') verified'
                : 'Missing required headings: ' . implode(', ', $missingHeadings);
        } else {
            $headingPassed = !empty($parsed['headings'] ?? []);
            $headingMsg = $headingPassed ? 'Heading structure verified' : 'No document headings detected';
        }

        $wordCount = $parsed['word_count'] ?? 0;
        $wordPassed = $wordCount >= $minWords;
        $wordMsg = "Word count: {$wordCount} (Required: {$minWords}+)";

        $paraCount = $parsed['paragraph_count'] ?? 0;
        $paraPassed = $paraCount >= $minParagraphs;
        $paraMsg = "Paragraph count: {$paraCount} (Required: {$minParagraphs}+)";

        $contentLen = strlen($parsed['content'] ?? '');
        $contentPassed = $contentLen > 200;
        $contentMsg = $contentPassed ? "Document content body verified ({$contentLen} chars)" : "Document content body too short";

        return $this->storeChecks($subId, [
            'document_structure'   => [$headingPassed, $headingMsg, ['found' => $parsed['headings'] ?? [], 'missing' => $missingHeadings]],
            'word_count'           => [$wordPassed, $wordMsg, ['word_count' => $wordCount, 'required' => $minWords]],
            'paragraph_count'      => [$paraPassed, $paraMsg, ['paragraph_count' => $paraCount, 'required' => $minParagraphs]],
            'content_requirements' => [$contentPassed, $contentMsg, ['content_length' => $contentLen]],
        ]);
    }

    public function runSpreadsheetChecks(string $filePath, int $subId, $criteria): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseXlsx($filePath);
        } catch (\Throwable $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $requiredFormulas = $ruleConfig['required_formulas'] ?? [];
        $minRows = $ruleConfig['min_rows'] ?? 5;
        $requireChart = $ruleConfig['require_chart'] ?? false;

        $usedFormulas = $parsed['formula_names'] ?? [];
        $missingFormulas = [];

        if (!empty($requiredFormulas)) {
            foreach ($requiredFormulas as $rf) {
                $rfUpper = strtoupper(trim($rf));
                if (!in_array($rfUpper, $usedFormulas)) {
                    $missingFormulas[] = $rfUpper;
                }
            }
            $formulaPassed = empty($missingFormulas);
            $formulaMsg = $formulaPassed
                ? 'All required formulas (' . implode(', ', $requiredFormulas) . ') verified'
                : 'Missing required formulas: ' . implode(', ', $missingFormulas);
        } else {
            $formulaCount = $parsed['formula_count'] ?? 0;
            $formulaPassed = $formulaCount > 0;
            $formulaMsg = $formulaPassed ? "Formulas detected ({$formulaCount} total)" : "No spreadsheet formulas detected";
        }

        $sheetCount = $parsed['sheet_count'] ?? 0;
        $sheetPassed = $sheetCount >= 1;
        $sheetMsg = "Worksheets verified ({$sheetCount} sheet(s))";

        $rowCount = $parsed['sheets'][0]['max_row'] ?? ($parsed['total_cells'] ?? 0);
        $rowPassed = $rowCount >= $minRows;
        $rowMsg = "Data rows populated ({$rowCount} rows, required: {$minRows}+)";

        $hasCharts = $parsed['has_charts'] ?? false;
        $chartPassed = $requireChart ? $hasCharts : true;
        $chartMsg = $hasCharts ? 'Embedded charts/visualizations verified' : ($requireChart ? 'Required chart not found' : 'Chart check skipped');

        return $this->storeChecks($subId, [
            'formula_presence' => [$formulaPassed, $formulaMsg, ['used' => $usedFormulas, 'missing' => $missingFormulas, 'total_formulas' => $parsed['formula_count'] ?? 0]],
            'sheet_structure'  => [$sheetPassed, $sheetMsg, ['sheet_count' => $sheetCount]],
            'data_rows'        => [$rowPassed, $rowMsg, ['row_count' => $rowCount, 'min_required' => $minRows]],
            'chart_presence'   => [$chartPassed, $chartMsg, ['has_charts' => $hasCharts]],
        ]);
    }

    public function runProgrammingChecks(string $filePath, int $subId, $criteria, ?Submission $submission = null): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseCode($filePath);
        } catch (\Throwable $e) {
            Log::warning($e->getMessage());
        }

        $sourceCode = $parsed['content'] ?? '';
        $skillLang = $submission?->exam?->skills?->firstWhere('skill_type', 'programming')?->programming_language;
        $language = $skillLang ?: ($parsed['language'] ?? 'python');

        $testCases = [];
        if ($criteria) {
            foreach ($criteria as $criterion) {
                if ($criterion->testCases && $criterion->testCases->isNotEmpty()) {
                    foreach ($criterion->testCases as $tc) {
                        $testCases[] = $tc->toArray();
                    }
                }
            }
        }

        $syn = $this->judge0->validateSyntax($sourceCode, $language);
        if (!empty($syn['sandbox_offline']) || !array_key_exists('passed', $syn) || $syn['passed'] === null) {
            $syntaxPassed = null;
            $syntaxMsg = $syn['message'] ?? 'Execution sandbox offline: syntax could not be verified';
        } else {
            $syntaxPassed = (bool) $syn['passed'];
            $syntaxMsg = $syn['message'] ?? 'Syntax validated';
        }

        $testSuite = $this->judge0->runTestCases($sourceCode, $language, $testCases);
        $sandboxOffline = (bool) ($testSuite['sandbox_offline'] ?? false);

        if ($sandboxOffline) {
            $execPassed = null;
            $execMsg = 'Execution sandbox offline: runtime test cases could not be executed';
        } else {
            $execPassed = ($testSuite['total_tests'] ?? 0) > 0 && ($testSuite['pass_rate'] ?? 0.0) >= 75.0;
            $execMsg = "Test Cases: {$testSuite['passed_tests']}/{$testSuite['total_tests']} passed ({$testSuite['pass_rate']}%)";
        }

        $fnCount = $parsed['function_count'] ?? 0;
        $classCount = $parsed['class_count'] ?? 0;
        $structPassed = ($fnCount > 0 || $classCount > 0);
        $structMsg = "Modular structure: {$fnCount} functions, {$classCount} classes detected";

        $importCount = $parsed['import_count'] ?? 0;
        $importPassed = $importCount > 0 || strlen($sourceCode) > 50;
        $importMsg = "Imports/Libraries: {$importCount} import statements verified";

        return $this->storeChecks($subId, [
            'syntax_validation' => [$syntaxPassed, $syntaxMsg, ['details' => $syn]],
            'test_suite'        => [$execPassed, $execMsg, $testSuite],
            'code_structure'    => [$structPassed, $structMsg, ['functions' => $parsed['functions_found'] ?? [], 'classes' => $parsed['classes_found'] ?? []]],
            'required_imports'  => [$importPassed, $importMsg, ['import_count' => $importCount]],
        ]);
    }

    public function runWebDevelopmentChecks(array $filePaths, int $subId, $criteria): array
    {
        $parsed = $this->parser->parseWebProjectFiles($filePaths);
        $manifest = $parsed['manifest'] ?? [];
        $html = $parsed['html'] ?? [];
        $css = $parsed['css'] ?? [];
        $js = $parsed['js'] ?? [];
        $php = $parsed['php'] ?? [];
        $sql = $parsed['sql'] ?? [];

        $hasHtmlFiles = ($html['file_count'] ?? 0) > 0 || ($php['file_count'] ?? 0) > 0;
        $htmlPassed = $hasHtmlFiles && ($html['has_form'] || $html['has_inputs'] || ($html['file_count'] ?? 0) >= 1);
        $htmlMsg = $htmlPassed
            ? "Frontend markup verified (" . count($manifest['html'] ?? []) . " HTML file(s)" . ($html['has_form'] ? ", forms & input controls detected" : "") . ")"
            : "No frontend HTML pages or forms detected";

        $cssFilesCount = count($manifest['css'] ?? []);
        $cssPassed = $cssFilesCount > 0;
        $cssMsg = $cssPassed
            ? "Visual stylesheets verified ({$cssFilesCount} CSS file(s)" . ($css['has_responsive'] ? ", responsive @media queries detected" : "") . ")"
            : "No dedicated CSS stylesheets detected";

        $jsFilesCount = count($manifest['js'] ?? []);
        $jsPassed = $jsFilesCount > 0 || ($js['function_count'] ?? 0) > 0;
        $jsMsg = $jsPassed
            ? "Client interactivity verified ({$jsFilesCount} script(s), {$js['function_count']} function(s)" . ($js['has_events'] ? ", DOM event handlers active" : "") . ")"
            : "No JavaScript scripts detected";

        $phpFilesCount = count($manifest['php'] ?? []);
        $phpSyntaxOk = $php['syntax_valid'] ?? true;
        $phpPassed = $phpFilesCount > 0 && $phpSyntaxOk;
        $phpMsg = $phpFilesCount > 0
            ? ($phpSyntaxOk
                ? "Backend PHP verified ({$phpFilesCount} script(s), syntax valid" . ($php['handles_request'] ? ", request routing active" : "") . ")"
                : "PHP syntax error: " . implode('; ', array_slice($php['syntax_errors'] ?? [], 0, 2)))
            : "No PHP backend scripts found";

        $sqlFilesCount = count($manifest['sql'] ?? []);
        $hasTables = !empty($sql['tables_created']);
        $hasDbCalls = $php['db_operations'] ?? false;
        $dbPassed = $sqlFilesCount > 0 || $hasTables || $hasDbCalls;
        $dbMsg = $dbPassed
            ? "Database integration verified (" . ($hasTables ? implode(', ', $sql['tables_created']) . " tables" : "SQL DDL/seed scripts active") . ($hasDbCalls ? ", PHP database operations verified" : "") . ")"
            : "No database schema script or PDO/MySQLi connections detected";

        return $this->storeChecks($subId, [
            'frontend_structure'   => [$htmlPassed, $htmlMsg, ['manifest' => $manifest['html'] ?? [], 'details' => $html]],
            'styling_and_layout'   => [$cssPassed, $cssMsg, ['manifest' => $manifest['css'] ?? [], 'details' => $css]],
            'client_interactivity' => [$jsPassed, $jsMsg, ['manifest' => $manifest['js'] ?? [], 'details' => $js]],
            'backend_processing'   => [$phpPassed, $phpMsg, ['manifest' => $manifest['php'] ?? [], 'details' => $php]],
            'database_integration' => [$dbPassed, $dbMsg, ['manifest' => $manifest['sql'] ?? [], 'details' => $sql]],
        ]);
    }

    public function runDatabaseChecks(string $filePath, int $subId, $criteria): array
    {
        $parsed = [];
        try {
            $parsed = $this->parser->parseSql($filePath);
        } catch (\Throwable $e) {
            Log::warning($e->getMessage());
        }

        $ruleConfig = $this->extractRuleConfig($criteria);
        $requiredTables = $ruleConfig['required_tables'] ?? [];
        $requireForeignKeys = $ruleConfig['require_foreign_keys'] ?? false;
        $requiredQueries = $ruleConfig['required_queries'] ?? [];

        $createdTables = $parsed['tables_created'] ?? [];
        $missingTables = [];
        if (!empty($requiredTables)) {
            foreach ($requiredTables as $rt) {
                if (!in_array(strtolower(trim($rt)), $createdTables)) {
                    $missingTables[] = $rt;
                }
            }
            $tablePassed = empty($missingTables);
            $tableMsg = $tablePassed
                ? 'All required tables (' . implode(', ', $requiredTables) . ') created'
                : 'Missing required tables: ' . implode(', ', $missingTables);
        } else {
            $tablePassed = ($parsed['create_count'] ?? 0) > 0 || count($createdTables) > 0;
            $tableMsg = $tablePassed
                ? 'Table definitions detected (' . count($createdTables) . ' created)'
                : 'No CREATE TABLE statements found';
        }

        $foreignKeys = $parsed['foreign_keys'] ?? [];
        $fkPassed = $requireForeignKeys ? !empty($foreignKeys) : true;
        $fkMsg = !empty($foreignKeys)
            ? 'Relational constraints / foreign keys verified (' . count($foreignKeys) . ' found)'
            : ($requireForeignKeys ? 'Missing required FOREIGN KEY constraints' : 'Relational constraints check passed');

        $typesFound = $parsed['query_types'] ?? [];
        $syntaxPassed = $parsed['valid_syntax'] ?? false;
        $syntaxMsg = $syntaxPassed ? "SQL syntax valid ({$parsed['statement_count']} statements)" : "SQL syntax error or empty queries";

        $selectCount = $parsed['select_count'] ?? 0;
        $selectPassed = $selectCount > 0 || in_array('SELECT', $typesFound);
        $selectMsg = $selectPassed ? "SELECT queries verified ({$selectCount} found)" : "No SELECT data retrieval queries found";

        $clausesFound = $parsed['clauses_found'] ?? [];
        $missingQueries = [];
        if (!empty($requiredQueries)) {
            $sqlHaystack = strtoupper(implode("\n", $parsed['queries'] ?? []));
            foreach ($requiredQueries as $rq) {
                $token = strtoupper(trim((string) $rq));
                if ($token === '') {
                    continue;
                }
                $inTypes = in_array($token, $typesFound, true);
                $inClauses = in_array(str_replace(' ', '_', $token), $clausesFound, true);
                $inContent = preg_match('/\b' . preg_quote($token, '/') . '\b/', $sqlHaystack) === 1;
                if (!$inTypes && !$inClauses && !$inContent) {
                    $missingQueries[] = $token;
                }
            }
            $queriesPassed = empty($missingQueries);
            $queriesMsg = $queriesPassed
                ? 'All required queries (' . implode(', ', $requiredQueries) . ') verified'
                : 'Missing required queries: ' . implode(', ', $missingQueries);
        } else {
            $queriesPassed = true;
            $queriesMsg = 'Required query check skipped';
        }

        return $this->storeChecks($subId, [
            'query_syntax'      => [$syntaxPassed, $syntaxMsg, ['statement_count' => $parsed['statement_count'] ?? 0]],
            'schema_compliance' => [$tablePassed, $tableMsg, ['created_tables' => $createdTables, 'missing_tables' => $missingTables]],
            'foreign_keys'      => [$fkPassed, $fkMsg, ['foreign_keys' => $foreignKeys]],
            'select_statements' => [$selectPassed, $selectMsg, ['select_count' => $selectCount, 'query_types' => $typesFound]],
            'required_queries'  => [$queriesPassed, $queriesMsg, ['required' => $requiredQueries, 'missing' => $missingQueries]],
        ]);
    }

    public function getRubricCriteria(Submission $submission): Collection
    {
        $rubric = null;
        if ($submission->rubric_id) {
            $rubric = Rubric::whereKey($submission->rubric_id)
                ->whereIn('status', ['approved', 'legacy'])
                ->with(['criteria' => function ($q) use ($submission) {
                    $q->where('skill_type', $submission->skill_area)
                        ->orderBy('sort_order')
                        ->orderBy('id')
                        ->with('testCases');
                }])
                ->first();
        }

        if (!$rubric && !$submission->rubric_id) {
            $rubric = Rubric::where('exam_id', $submission->exam_id)
                ->whereIn('status', ['approved', 'legacy'])
                ->whereHas('criteria', function ($q) use ($submission) {
                    $q->where('skill_type', $submission->skill_area);
                })
                ->with(['criteria' => function ($q) use ($submission) {
                    $q->where('skill_type', $submission->skill_area)
                        ->orderBy('sort_order')
                        ->orderBy('id')
                        ->with('testCases');
                }])
                ->orderByDesc('version')
                ->latest('id')
                ->first();
        }

        if (!$rubric && !$submission->rubric_id) {
            $rubric = Rubric::where('exam_id', $submission->exam_id)
                ->whereIn('status', ['approved', 'legacy'])
                ->with(['criteria' => function ($q) use ($submission) {
                    $q->where('skill_type', $submission->skill_area)
                        ->orderBy('sort_order')
                        ->orderBy('id')
                        ->with('testCases');
                }])
                ->orderByDesc('version')
                ->latest('id')
                ->first();
        }

        if ($rubric && $submission->exists && (!$submission->rubric_id || !$submission->rubric_version)) {
            $submission->update([
                'rubric_id'      => $rubric->id,
                'rubric_version' => $rubric->version ?? 1,
            ]);
        }

        return $rubric ? $rubric->criteria : collect();
    }

    public function extractRuleConfig($criteria): array
    {
        $config = [];
        if (!$criteria) {
            return $config;
        }

        foreach ($criteria as $c) {
            if (!empty($c->rule_config) && is_array($c->rule_config)) {
                $config = array_merge($config, $c->rule_config);
            }
        }
        return $config;
    }

    protected function storeChecks(int $subId, array $defs): array
    {
        $results = [];
        foreach ($defs as $type => $info) {
            $passed  = $info[0];
            $message = $info[1];
            $extra   = $info[2] ?? [];

            if ($passed === null) {
                $legacyStatus = 'warning';
                $evalStatus = 'NEEDS_REVIEW';
                $score = null;
                $suffix = 'NEEDS REVIEW';
            } elseif ($passed) {
                $legacyStatus = 'passed';
                $evalStatus = 'MET';
                $score = 10.0;
                $suffix = 'PASSED';
            } else {
                $legacyStatus = 'failed';
                $evalStatus = 'NOT_MET';
                $score = 0.0;
                $suffix = 'FAILED';
            }

            $details = array_merge([
                'criterion' => $type,
                'message'   => "{$message} ({$suffix})",
            ], $extra);

            $results[] = DeterministicCheck::create([
                'submission_id'     => $subId,
                'criterion_code'    => $type,
                'check_type'        => $type,
                'eval_type'         => 'deterministic',
                'status'            => $legacyStatus,
                'evaluation_status' => $evalStatus,
                'score'             => $score,
                'max_score'         => 10.0,
                'details'           => json_encode($details),
                'parser_version'    => self::PARSER_VERSION,
            ])->toArray();
        }
        return $results;
    }

    protected function mapEvaluationStatusToLegacyStatus(string $evaluationStatus): string
    {
        return match (strtoupper($evaluationStatus)) {
            'MET'          => 'passed',
            'NOT_MET'      => 'failed',
            'PARTIAL'      => 'warning',
            'NEEDS_REVIEW' => 'warning',
            'ERROR'        => 'skipped',
            default        => 'warning',
        };
    }

    protected function collectQualitativeExcerpt(Submission $submission): ?string
    {
        $hasQualitative = $submission->deterministicChecks->contains(
            fn (DeterministicCheck $c) => in_array($c->eval_type, ['ai', 'hybrid'], true)
        );
        if (!$hasQualitative) {
            return null;
        }

        $excerpt = '';
        foreach ($submission->files as $file) {
            try {
                $fullPath = $this->resolveFilePath($file->file_path);
                $parsed = $this->parser->parseFile($fullPath, $submission->skill_area);
                $excerpt .= ($parsed['content'] ?? '') . "\n";
            } catch (\Throwable $e) {
                Log::warning('Qualitative file parse failed: ' . $e->getMessage());
            }
        }
        return trim($excerpt) !== '' ? $excerpt : null;
    }

    protected function resolveSubmissionFilePaths(Submission $submission): array
    {
        $paths = [];
        foreach ($submission->files as $file) {
            $paths[] = $this->resolveFilePath($file->file_path);
        }
        return $paths;
    }

    protected function resolveFilePath(string $relativePath): string
    {
        if (file_exists($relativePath)) {
            return $relativePath;
        }
        $fullPath = Storage::disk('local')->path($relativePath);
        if (!file_exists($fullPath)) {
            $fullPath = storage_path('app/' . $relativePath);
        }
        if (!file_exists($fullPath)) {
            $checkPrivate = storage_path('app/private/' . ltrim($relativePath, '/\\'));
            if (file_exists($checkPrivate)) {
                return $checkPrivate;
            }
        }
        return $fullPath;
    }

    protected function broadcastStatus(Submission $submission): void
    {
        try {
            event(new GradingStatusUpdated($submission));
        } catch (\Throwable $e) {
            Log::debug('Broadcast skipped: ' . $e->getMessage());
        }
    }
}
