<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Offer extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_COUNTERED = 'countered';

    public const STATUS_ACCEPTED = 'accepted';

    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'service_job_id',
        'worker_id',
        'proposed_price',
        'counter_price',
        'countered_at',
        'message',
        'status',
    ];

    protected $appends = [
        'current_price',
    ];

    protected function casts(): array
    {
        return [
            'countered_at' => 'datetime',
        ];
    }

    /**
     * The amount the customer and worker are currently agreeing on, whichever
     * is the latest. Exposed to the API as `current_price`.
     */
    protected function currentPrice(): Attribute
    {
        return Attribute::get(fn () => (int) ($this->counter_price ?? $this->proposed_price));
    }

    public function job(): BelongsTo
    {
        return $this->belongsTo(ServiceJob::class, 'service_job_id');
    }

    public function worker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'worker_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(OfferMessage::class);
    }

    public function isSettled(): bool
    {
        return in_array($this->status, [self::STATUS_ACCEPTED, self::STATUS_REJECTED], true);
    }
}
