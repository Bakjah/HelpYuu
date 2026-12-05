<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CampusLocation extends Model
{
    protected $fillable = ['name', 'code', 'latitude', 'longitude'];

    public function jobs(): HasMany
    {
        return $this->hasMany(ServiceJob::class, 'location_id');
    }
}
