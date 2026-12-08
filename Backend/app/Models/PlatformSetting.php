<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    protected $fillable = ['key', 'value', 'label', 'group'];

    public static function defaults(): array
    {
        return [
            ['key' => 'chat_lock_hours', 'value' => '24', 'label' => 'Chat lock (hours)', 'group' => 'messaging'],
            ['key' => 'platform_fee_percent', 'value' => '0', 'label' => 'Platform fee (%)', 'group' => 'pricing'],
            ['key' => 'auto_approve_worker', 'value' => '0', 'label' => 'Auto-approve workers', 'group' => 'verification'],
        ];
    }
}
