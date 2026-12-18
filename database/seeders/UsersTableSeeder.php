<?php

namespace Database\Seeders;

use DB;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;

class UsersTableSeeder extends Seeder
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
        $table = $_db . '.users';

        // Make sure table is empty
        if (DB::table($table)->get()->count() == 0) {
            $_gdb = \Config::get('database.connections.globaldb.database');
            $globalSettings = DB::table($_gdb . '.global_settings')
                ->whereIn('name', ['server_admin', 'server_admin_pass'])
                ->pluck('value', 'name');

            $email = $globalSettings['server_admin'] ?? 'ServerAdmin';
            $password = $globalSettings['server_admin_pass'] ?? Hash::make('ChangeMeNow!');

            DB::table($table)->insert([
                [
                    'id'        => 1,
                    'name'      => Crypt::encryptString('Server Administrator'),
                    'email'     => $email,
                    'password'  => $password,
                    'inst_id'   => 1,
                    'is_active' => 1,
                ],
            ]);
        }
    }
}
