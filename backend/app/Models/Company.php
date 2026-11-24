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

    // Never send the password (even hashed) to the browser.
    protected $hidden = ['password'];

    protected $casts = [
        'stats' => 'array',
        'password' => 'hashed',
    ];

    /** Company Admin login lookup: usernames are matched case-insensitively. */
    public static function findByUsername(string $username): ?self
    {
        return static::whereRaw('lower(username) = ?', [mb_strtolower(trim($username))])->first();
    }

    public function apps()
    {
        return $this->hasMany(AppMapping::class, 'company_key', 'key');
    }

    public function users()
    {
        return $this->hasMany(TenantUser::class, 'company_key', 'key');
    }
}
