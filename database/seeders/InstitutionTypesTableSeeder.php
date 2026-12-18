<?php

namespace Database\Seeders;

use DB;
use Illuminate\Database\Seeder;

class InstitutionTypesTableSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        // If consodb not set, seed the template database
        $_db = \Config::get('database.connections.consodb.database');
        if ($_db == 'db-name-isbad' || $_db == '') {
            $_db = \Config::get('database.connections.con_template.database');
        }
        $table = $_db . '.institutiontypes';

        // Make sure table is empty
        if (DB::table($table)->get()->count() == 0) {
            DB::table($table)->insert([
                ['id' => 1,  'name' => '(Not classified)'],
                ['id' => 2,  'name' => 'Mixed Associate Large'],
                ['id' => 3,  'name' => 'Mixed Associate Medium'],
                ['id' => 4,  'name' => 'Mixed Associate Small'],
                ['id' => 5,  'name' => 'Mixed Associate/Baccalaureate'],
                ['id' => 6,  'name' => 'Mixed Baccalaureate'],
                ['id' => 7,  'name' => 'Mixed Undergraduate/Graduate-Doctorate Large'],
                ['id' => 8,  'name' => 'Mixed Undergraduate/Graduate-Doctorate Medium'],
                ['id' => 9,  'name' => 'Mixed Undergraduate/Graduate-Doctorate Small'],
                ['id' => 10, 'name' => 'Mixed Undergraduate/Graduate-Master\'s Large/Medium'],
                ['id' => 11, 'name' => 'Mixed Undergraduate/Graduate-Master\'s Small'],
                ['id' => 12, 'name' => 'Professions-focused Associate Large/Medium'],
                ['id' => 13, 'name' => 'Professions-focused Associate Small'],
                ['id' => 14, 'name' => 'Professions-focused Associate/Baccalaureate'],
                ['id' => 15, 'name' => 'Professions-focused Baccalaureate Medium'],
                ['id' => 16, 'name' => 'Professions-focused Baccalaureate Small'],
                ['id' => 17, 'name' => 'Professions-focused Undergraduate/Graduate-Doctorate Large'],
                ['id' => 18, 'name' => 'Professions-focused Undergraduate/Graduate-Doctorate Medium'],
                ['id' => 19, 'name' => 'Professions-focused Undergraduate/Graduate-Doctorate Small'],
                ['id' => 20, 'name' => 'Professions-focused Undergraduate/Graduate-Master\'s Large/Medium'],
                ['id' => 21, 'name' => 'Professions-focused Undergraduate/Graduate-Master\'s Small'],
                ['id' => 22, 'name' => 'Special Focus: Applied and Career Studies'],
                ['id' => 23, 'name' => 'Special Focus: Arts and Sciences'],
                ['id' => 24, 'name' => 'Special Focus: Arts, Music, and Design'],
                ['id' => 25, 'name' => 'Special Focus: Business'],
                ['id' => 26, 'name' => 'Special Focus: Graduate Studies'],
                ['id' => 27, 'name' => 'Special Focus: Law'],
                ['id' => 28, 'name' => 'Special Focus: Medical Schools and Centers'],
                ['id' => 29, 'name' => 'Special Focus: Nursing'],
                ['id' => 30, 'name' => 'Special Focus: Other Health Professions'],
                ['id' => 31, 'name' => 'Special Focus: Technology, Engineering, and Sciences'],
                ['id' => 32, 'name' => 'Special Focus: Theological Studies'],
                ['id' => 33, 'name' => 'Special Focus Two-Year: Technical Professions'],
            ]);
        }
    }
}
