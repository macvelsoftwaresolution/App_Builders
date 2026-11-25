<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppMapping extends Model
{
    protected $fillable = [
        'company_key',
        'num',
        'name',
        'users_count',
        'status',
        'desc',
        'app_link',
        'admin_link',
        'btn_label',
        'content_editable',
        'purchase_status',
        'owner',
        'scratch_code',
        'scratch_codes',
        'qr_enabled',
        'qr_destination',
        'language',
        'custom_qr_image',
        'api_url',
        'api_key',
        'last_synced_at',
        'last_sync_error'
    ];

    /** The app's integration key never leaves the server; the UI only sees whether one is set. */
    protected $hidden = ['api_key'];

    protected $appends = ['has_api_key'];

    protected $casts = [
        'content_editable' => 'boolean',
        'qr_enabled' => 'boolean',
        'scratch_codes' => 'array',
        'api_key' => 'encrypted',
        'last_synced_at' => 'datetime'
    ];

    public function getHasApiKeyAttribute(): bool
    {
        return !empty($this->attributes['api_key'] ?? null);
    }

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_key', 'key');
    }
}
