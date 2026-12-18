<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $types = [
            1  => '(Not classified)',
            2  => 'Mixed Associate Large',
            3  => 'Mixed Associate Medium',
            4  => 'Mixed Associate Small',
            5  => 'Mixed Associate/Baccalaureate',
            6  => 'Mixed Baccalaureate',
            7  => 'Mixed Undergraduate/Graduate-Doctorate Large',
            8  => 'Mixed Undergraduate/Graduate-Doctorate Medium',
            9  => 'Mixed Undergraduate/Graduate-Doctorate Small',
            10 => 'Mixed Undergraduate/Graduate-Master\'s Large/Medium',
            11 => 'Mixed Undergraduate/Graduate-Master\'s Small',
            12 => 'Professions-focused Associate Large/Medium',
            13 => 'Professions-focused Associate Small',
            14 => 'Professions-focused Associate/Baccalaureate',
            15 => 'Professions-focused Baccalaureate Medium',
            16 => 'Professions-focused Baccalaureate Small',
            17 => 'Professions-focused Undergraduate/Graduate-Doctorate Large',
            18 => 'Professions-focused Undergraduate/Graduate-Doctorate Medium',
            19 => 'Professions-focused Undergraduate/Graduate-Doctorate Small',
            20 => 'Professions-focused Undergraduate/Graduate-Master\'s Large/Medium',
            21 => 'Professions-focused Undergraduate/Graduate-Master\'s Small',
            22 => 'Special Focus: Applied and Career Studies',
            23 => 'Special Focus: Arts and Sciences',
            24 => 'Special Focus: Arts, Music, and Design',
            25 => 'Special Focus: Business',
            26 => 'Special Focus: Graduate Studies',
            27 => 'Special Focus: Law',
            28 => 'Special Focus: Medical Schools and Centers',
            29 => 'Special Focus: Nursing',
            30 => 'Special Focus: Other Health Professions',
            31 => 'Special Focus: Technology, Engineering, and Sciences',
            32 => 'Special Focus: Theological Studies',
            33 => 'Special Focus Two-Year: Technical Professions',
        ];

        foreach ($types as $id => $name) {
            DB::connection('consodb')->table('institutiontypes')->updateOrInsert(
                ['id' => $id],
                ['name' => $name]
            );
        }

        DB::connection('consodb')->table('institutions')->where('type_id', 34)->update(['type_id' => 1]);
        DB::connection('consodb')->table('institutiontypes')->where('id', 34)->delete();
    }

    public function down(): void
    {
        // Forward-only classification update
    }
};
