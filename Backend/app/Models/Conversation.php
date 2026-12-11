<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Conversation extends Model
{
    /**
     * How long a conversation stays writable after its last message.
     */
    public const LOCK_WINDOW_HOURS = 24;

    protected $fillable = [
        'service_job_id',
        'customer_id',
        'worker_id',
        'last_message_at',
        'expires_at',
        'locked_at',
    ];

    protected function casts(): array
    {
        return [
            'last_message_at' => 'datetime',
            'expires_at' => 'datetime',
            'locked_at' => 'datetime',
        ];
    }

    public function job(): BelongsTo
    {
        return $this->belongsTo(ServiceJob::class, 'service_job_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function worker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'worker_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ChatMessage::class);
    }

    /**
     * A conversation closes 24 hours after the last message and never reopens.
     */
    public function isLocked(): bool
    {
        if ($this->locked_at) {
            return true;
        }

        return $this->expires_at !== null && now()->greaterThanOrEqualTo($this->expires_at);
    }

    public function lock(): void
    {
        if (! $this->locked_at) {
            $this->forceFill(['locked_at' => now()])->save();
        }
    }

    /**
     * Sending a message restarts the 24-hour window.
     */
    public function extendWindow(): void
    {
        $sentAt = now();

        $this->forceFill([
            'last_message_at' => $sentAt,
            'expires_at' => $sentAt->copy()->addHours(self::LOCK_WINDOW_HOURS),
            'locked_at' => null,
        ])->save();
    }

    /**
     * Seconds left before the conversation locks, zero once it is closed.
     */
    public function secondsUntilLock(): int
    {
        if ($this->isLocked() || ! $this->expires_at) {
            return 0;
        }

        return (int) max(0, now()->diffInSeconds($this->expires_at, false));
    }

    public function partnerFor(User $user): ?User
    {
        if ($user->id === $this->customer_id) {
            return $this->worker;
        }

        if ($user->id === $this->worker_id) {
            return $this->customer;
        }

        return null;
    }

    public function involves(User $user): bool
    {
        return $user->id === $this->customer_id || $user->id === $this->worker_id;
    }
}
