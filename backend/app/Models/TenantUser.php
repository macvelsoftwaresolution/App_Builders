<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantUser extends Model
{
    protected $primaryKey = 'id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'company_key',
        'name',
        'email',
        'app_access',
        'status'
    ];

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_key', 'key');
    }
}
