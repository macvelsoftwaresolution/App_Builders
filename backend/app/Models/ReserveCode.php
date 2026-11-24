<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReserveCode extends Model
{
    protected $fillable = [
        'mapping_id',
        'company_key',
        'code',
        'status',
        'help_ticket_id',
        'issued_to',
        'issued_at',
    ];

    protected $casts = [
        'mapping_id' => 'integer',
        'issued_at' => 'datetime',
    ];
}
