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
        'custom_qr_image'
    ];

    protected $casts = [
        'content_editable' => 'boolean',
        'qr_enabled' => 'boolean',
        'scratch_codes' => 'array'
    ];

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_key', 'key');
    }
}
