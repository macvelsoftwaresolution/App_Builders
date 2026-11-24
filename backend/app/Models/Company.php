<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Company extends Model
{
    protected $primaryKey = 'id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'key',
        'name',
        'domain',
        'email',
        'phone',
        'username',
        'password',
        'location',
        'admin',
        'approval',
        'policy',
        'stats'
    ];

    protected $casts = [
        'stats' => 'array',
    ];

    public function apps()
    {
        return $this->hasMany(AppMapping::class, 'company_key', 'key');
    }

    public function users()
    {
        return $this->hasMany(TenantUser::class, 'company_key', 'key');
    }
}
