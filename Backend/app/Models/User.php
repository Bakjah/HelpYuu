<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'nim',
        'phone',
        'password',
        'role',
        'ktm_path',
        'verification_status',
        'rating_avg',
        'rating_count',
        'services',
        'bio',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'rating_avg' => 'float',
            'services' => 'array',
            'wallet_balance' => 'integer',
        ];
    }

    /**
     * Recalculates the cached reputation from the reviews a worker actually received.
     */
    public function refreshReputation(): void
    {
        $reviews = $this->receivedReviews()->get(['rating']);

        $this->forceFill([
            'rating_avg' => $reviews->isEmpty() ? 0 : round($reviews->avg('rating'), 2),
            'rating_count' => $reviews->count(),
        ])->save();
    }

    public function postedJobs(): HasMany
    {
        return $this->hasMany(ServiceJob::class, 'customer_id');
    }

    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class, 'worker_id');
    }

    public function receivedReviews(): HasMany
    {
        return $this->hasMany(Review::class, 'worker_id');
    }

    public function walletTransactions(): HasMany
    {
        return $this->hasMany(WalletTransaction::class, 'worker_id');
    }

    public function withdrawals(): HasMany
    {
        return $this->hasMany(Withdrawal::class, 'worker_id');
    }
}
