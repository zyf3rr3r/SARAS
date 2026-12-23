<?php

namespace App\Support;

/** Extract cell references from a sum or scalar product without executing workbook formulas. */
final class SpreadsheetFormulaTerms
{
    private int $index = 0;
    private array $terms = [];

    private function __construct(private array $tokens, private string $operator)
    {
    }

    public static function extract(string $formula, string $operator): ?array
    {
        $tokens = preg_split('/([+*(),])/', $formula, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY);
        if (!$tokens || count($tokens) > 512) {
            return null;
        }
        $parser = new self($tokens, $operator);
        return $parser->expression(0) && $parser->index === count($tokens) ? $parser->terms : null;
    }

    private function consume(string $token): bool
    {
        if (($this->tokens[$this->index] ?? null) !== $token) {
            return false;
        }
        ++$this->index;
        return true;
    }

    private function expression(int $depth): bool
    {
        if ($depth > 32) {
            return false;
        }

        do {
            $token = $this->tokens[$this->index++] ?? '';
            if (preg_match('/^[A-Z]+[1-9][0-9]{0,6}$/D', $token)) {
                $this->terms[] = $token;
            } elseif ($this->operator === '*' && preg_match('/^1(?:\.0+)?$/D', $token)) {
                continue;
            } elseif ($token === '(') {
                if (!$this->expression($depth + 1) || !$this->consume(')')) {
                    return false;
                }
            } elseif (!$this->functionCall($token, $depth)) {
                return false;
            }
        } while ($this->consume($this->operator));

        return true;
    }

    private function functionCall(string $name, int $depth): bool
    {
        $sum = $this->operator === '+';
        if (!in_array($name, $sum ? ['SUM'] : ['PRODUCT', 'SUMPRODUCT', 'SUM'], true) || !$this->consume('(')) {
            return false;
        }

        // SUM(B2*C2) preserves a scalar product. SUM(B2,C2) adds its operands.
        $allowList = $sum || $name !== 'SUM';
        do {
            $arg = $this->tokens[$this->index] ?? '';
            if ($sum && preg_match('/^[A-Z]+[1-9][0-9]{0,6}:[A-Z]+[1-9][0-9]{0,6}$/D', $arg)) {
                $this->terms[] = $arg;
                ++$this->index;
            } elseif (!$this->expression($depth + 1)) {
                return false;
            }
        } while ($allowList && $this->consume(','));

        return $this->consume(')');
    }
}
