<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ServiceJob extends Model
{
    public const STATUS_OPEN = 'open';

    public const STATUS_NEGOTIATING = 'negotiating';

    public const STATUS_ACCEPTED = 'accepted';

    public const STATUS_IN_PROGRESS = 'in_progress';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'customer_id',
        'category_id',
        'location_id',
        'title',
        'description',
        'schedule',
        'route',
        'estimated_duration',
        'customer_note',
        'address_detail',
        'difficulty',
        'budget_min',
        'budget_max',
        'status',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(CampusLocation::class, 'location_id');
    }

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function isOpenForOffers(): bool
    {
        return in_array($this->status, [self::STATUS_OPEN, self::STATUS_NEGOTIATING], true);
    }

    /**
     * The five buckets behind the "My Jobs" tabs.
     */
    public function customerTab(): string
    {
        return match ($this->status) {
            self::STATUS_OPEN => 'finding_helper',
            self::STATUS_NEGOTIATING => 'choosing_helper',
            self::STATUS_ACCEPTED, self::STATUS_IN_PROGRESS => 'active',
            self::STATUS_COMPLETED => 'completed',
            default => 'cancelled',
        };
    }
}
