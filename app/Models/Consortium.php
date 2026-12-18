<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consortium extends Model
{
    /**
     * The database table used by the model.
     */
    protected $connection = 'globaldb';
    protected $table = 'consortia';

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'ccp_key',
        'name',
        'admin_name',
        'email',
        'fiscalYr',
        'language',
        'theme',
        'time_zone',
        'session_timeout',
        'is_active',
    ];

    protected $casts = [
        'id' => 'integer',
        'is_active' => 'integer',
        'session_timeout' => 'integer',
    ];

    public function effectiveFiscalYr(): string
    {
        return $this->fiscalYr ?: config('ccplus.fiscalYr', 'January');
    }

    public function ingests()
    {
        return $this->hasMany('App\Models\HarvestLog');
    }
}
