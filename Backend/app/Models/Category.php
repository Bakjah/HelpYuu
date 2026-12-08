<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'slug', 'description', 'base_price', 'min_price', 'max_price'];

    protected function casts(): array
    {
        return [
            'base_price' => 'integer',
            'min_price' => 'integer',
            'max_price' => 'integer',
        ];
    }

    public function jobs(): HasMany
    {
        return $this->hasMany(ServiceJob::class);
    }

    /**
     * The recommended budget range for a job of the given difficulty.
     *
     * @return array{0: int, 1: int}
     */
    public function suggestedRange(string $difficulty): array
    {
        $multiplier = match ($difficulty) {
            'hard' => 1.5,
            'medium' => 1.25,
            default => 1.0,
        };

        $base = $this->base_price * $multiplier;

        return [
            (int) max($this->min_price, round($base * 0.9 / 1000) * 1000),
            (int) min($this->max_price, round($base * 1.1 / 1000) * 1000),
        ];
    }
}
