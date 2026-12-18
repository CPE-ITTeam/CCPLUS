<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::connection('globaldb')->table('consortia', function (Blueprint $table) {
            if (!Schema::connection('globaldb')->hasColumn('consortia', 'time_zone')) {
                $table->string('time_zone', 64)->nullable()->after('theme');
            }
        });
    }

    public function down(): void
    {
        Schema::connection('globaldb')->table('consortia', function (Blueprint $table) {
            if (Schema::connection('globaldb')->hasColumn('consortia', 'time_zone')) {
                $table->dropColumn('time_zone');
            }
        });
    }
};
