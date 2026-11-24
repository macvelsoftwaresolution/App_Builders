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
        'phone',
        'role',
        'department',
        'app_access',
        'status',
        'notes'
    ];

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_key', 'key');
    }
}
