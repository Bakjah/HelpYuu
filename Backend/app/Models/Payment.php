<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Payment extends Model
{
    protected $fillable = [
        'service_job_id',
        'offer_id',
        'midtrans_order_id',
        'amount',
        'method',
        'status',
        'snap_token',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'paid_at' => 'datetime',
        ];
    }

    public function job(): BelongsTo
    {
        return $this->belongsTo(ServiceJob::class, 'service_job_id');
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }

    /**
     * The wallet entry the helper earned from this job, once the job is finished.
     */
    public function walletTransaction(): HasOne
    {
        return $this->hasOne(WalletTransaction::class, 'service_job_id', 'service_job_id');
    }
}
