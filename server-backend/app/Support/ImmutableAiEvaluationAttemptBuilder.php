<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use LogicException;

class ImmutableAiEvaluationAttemptBuilder extends Builder
{
    public function update(array $values): int
    {
        throw new LogicException('AI evaluation attempt records are immutable and cannot be updated.');
    }

    public function delete(): mixed
    {
        throw new LogicException('AI evaluation attempt records are append-only and cannot be deleted.');
    }

    public function forceDelete(): mixed
    {
        throw new LogicException('AI evaluation attempt records are append-only and cannot be force-deleted.');
    }

    public function upsert(array $values, $uniqueBy, $update = null): int
    {
        throw new LogicException('AI evaluation attempt records are append-only and cannot be upserted.');
    }
}
