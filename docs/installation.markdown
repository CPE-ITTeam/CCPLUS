# CC-PLUS Installation Instructions

**This code is still under development, and may change. Stable releases should install and work with no, or minimal, adjustment(s). Be advised: interim and development releases may require care, feeding, customizing, and bug-fixing for the system to work well for your specific environment.**

Once the application is installed, the application administrator will need to configure the membership of the consortia, users who will be using the data along with their roles, and the report providers. The schedule of data harvesting is also configurable and involves validation and storage in the database. Raw report data files can be saved as they are received as JSON (encrypted in the filesystem). Harvested data stored in the database can then be queried to build, display, and/or download faceted reports.


## Table of Contents
* [Prerequisites](#prerequisites)
* [Installation](#installation)
    + [Step 1: Apache](#step-1-apache)
    + [Step 2: Download the Application](#step-2-download-the-application)
    + [Step 3: Setup the Environment](#step-3-setup-the-environment)
    + [Step 4: Install the Application](#step-4-install-the-application)
    + [Step 5: Update the Webserver Directory](#step-5-update-the-webserver-directory)
    + [Step 6: Setup Initial Databases](#step-6-setup-initial-databases)
    + [Step 7: Migrate Initial Database Tables](#step-7-migrate-initial-database-tables)
    + [Step 8: Seed Tables](#step-8-seed-tables)
    + [Step 9: Add a Consortium](#step-9-add-a-consortium)
    + [Step 10: Reset Server Administrator](#step-10-reset-server-administrator)
    + [Step 11: Update Global Providers](#step-11-update-global-providers)
    + [Step 12: Define Harvesting Schedule (Optional)](#step-12-define-harvesting-schedule-optional)
    + [Step 13: Add Scheduler to System Cron](#step-13-add-scheduler-to-system-cron)
* [CC-Plus Artisan Commands](#cc-plus-artisan-commands)
* [License](#license)

## Prerequisites
* Apache 2.4+
	* Make sure `mod_rewrite` is enabled
* MySQL (5.7.9+) or MariaDB (10.3+)
    (Note that MySQL 8.x may have installation issues relating to GRANT commands)
* PHP: 8.3+ including
	* php-gd
	* php-xml
	* php-zip
	* php-mysql
	* php-mbstring
	* libapache2-mod-php
* Node.js and npm
* Composer
* Git

## Installation (Un*x)

### Step 1: Apache
Make sure you have a working [apache server configured](https://apache.org), including `mod_rewrite`, for serving the publicly-accessible elements of the CC-Plus application. For the purposes of these instructions, we will refer to this place as: `/var/www/ccplus/`.

Define the public-facing web directory settings something similar to those below. Note that increasing the TimeOut value is likely necessary for refreshing the COUNTER registry from the user interface.
>
>       DocumentRoot "/var/www/ccplus"
>
>      <Directory "/var/www/ccplus">
>          Options Indexes FollowSymLinks MultiViews
>          AllowOverride All
>          Order allow,deny
>          allow from all
>      </Directory>
>
>      TimeOut 300

Enable mod_rewrite for Apache:
```bash
   mkdir /var/www/ccplus
```
(Enabling in Linux - other O/S's may differ)
```bash
   a2enmod rewrite;
   service apache2 restart
```
PHP memory settings need to be generous to support the harvesting and decoding of large JSON reports. The initial recommendation is to set the memory limit to 1024M and increase from there, if necessary:
> In `/etc/php.ini`, `/etc/php/V.v/apache2/php.ini`, or equivalent
>
> Maximum amount of memory a script may consume (128MB)
> http://php.net
>
>> ; memory_limit = 128M
>>
>> memory_limit = 1024M
>

Firewalls, SSL/HTTPS, or other organizational requirements are not addressed in this document.

### Step 2: Download the Application
The Laravel application itself, including encryption keys, output, logs, etc., should exist outside the served Apache folder. Download the repository for the application to `/usr/local` and allow `git` to create the folder `CCPlus`:
```bash
  cd /usr/local;
  git clone https://github.com;
  cd CCPlus
```

### Step 3: Setup the Environment
Next, the local `.env` needs to be modified to match the current host environment. Use your preferred editor to open and modify the `.env` file:
```bash
  cp .env.example .env;
  chmod 670 .env;
  vi .env
```
* Assign `VITE_APP_URL` to the URL that your webserver uses to connect to your public documents folder (Step 1, above)
* Update the application time zone `APP_TIMEZONE` and `APP_LOCALE` to match your host system (default to `'America/New_York'` and `'en'`). These seed the initial Server Settings (which can also be customized later in the **Server Settings** UI alongside theme, language, time zone, and session timeout).
* Assign database credentials (a user with rights to create databases and grant privileges) for BOTH the `globaldb` and `con_template` `DB_CONNECTION` groups:
    * `DB_USERNAME`, `DB_PASSWORD`, `DB_USERNAME2`, `DB_PASSWORD2`
* Update settings for connecting to email and SMTP services (will vary depending on server environment). These settings are necessary for the system to generate forgotten-password reset links:
    * `MAIL_MAILER`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_ENCRYPTION`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`
* **Note:** The template database (`ccplus_con_template`) is used to create and propagate new instances to the system. There is no application interface access to the data and tables in this database; any direct changes to this database must be made via migrations or MySQL/MariaDB at the system level.

### Step 4: Install the Application
Begin by running Composer install:
```bash
  composer install
```
And then install npm dependencies:
```bash
  npm install
```
You also need to generate an encryption key for the application and initialize the configuration cache. The key will be used to encrypt raw JSON reports and sensitive application data, **not** passwords. This only needs to be done during installation. Resetting this key later will make any existing saved data unrecoverable unless you maintain a record of all previous key values. This command will update `.env` with a unique value for `APP_KEY`:
```bash
  php artisan key:generate;
  php artisan config:cache
```
Next, run npm to build the application and the publicly-accessible assets for the webserver:
```bash
  npm run build
```
The webserver will need write access to some folders within the application folder. Assuming the webserver executes with group membership `www-data`:
```bash
  cd /usr/local/CCPlus/;
  chown -R root:www-data storage;
  chmod -R 775 storage;
  chown root:www-data bootstrap/cache;
  chmod 775 bootstrap/cache;
```

### Step 5: Update the Webserver Directory
Ensure that the value of the `_CCPHOME_` variable in the public webserver `index.php` matches your installation path. Modify `public/index.php` to reflect the installation path for the application; the default/preset is `/usr/local/CCPlus`:
```bash
  cd /usr/local/CCPlus/public/;
  mv index.php.example ./index.php
```
> If you are installing the application to a location other than `/usr/local/CCPlus`, open `index.php` with your favorite editor and modify this line as necessary (include a trailing slash):
>
> `define('_CCPHOME_','/Your/application/installation/path/');`

Copy the publicly accessible files to the public webserver folder:
```bash
  cp -r /usr/local/CCPlus/public/. /var/www/ccplus/;
  chown -R root:www-data /var/www/ccplus
```

### Step 6: Setup Initial Databases
Create the two initial CC-Plus databases (using the same user defined in Step 3 above):
```bash
   mysql
```
```sql
    create database ccplus_global;
    create database ccplus_con_template;
    quit
```


### Step 7: Migrate Initial Database Tables
The tables in the `ccplus_global` database are shared by all consortia within the host system:
```bash
  cd /usr/local/CCPlus;
  php artisan migrate:fresh --database=globaldb --path=database/migrations/global
```
```
  Dropped all tables successfully
  Migration table created successfully
  Migrating: 2019_07_12_200315_create_datatypes_table
     . . .
  Migrated: 2026_12_18_120000_add_time_zone_to_consortia_table
```

The tables in the `ccplus_con_template` database are cloned when creating new consortia for CC-Plus:
```bash
  php artisan migrate:fresh --database=con_template --path=database/migrations/con_template
```
```
  Dropped all tables successfully
  Migration table created successfully
  Migrating: 2019_07_16_111258_create_institutiontypes_table
     . . .
  Migrated: 2026_12_18_130000_update_institution_types_carnegie_2025
```

### Step 8: Seed Tables
Initial lookup tables and global settings in both `ccplus_global` and `ccplus_con_template` need to be seeded:
```bash
  php artisan db:seed
```
```
  Seeding: Database\Seeders\GlobalSettingSeeder
     . . .
  Seeded: Database\Seeders\ConnectionFieldSeeder
```
### Step 9: Add a Consortium
The `ccplus:addconsortium` command script prompts for inputs and creates the new consortium (inheriting default fiscal year, language, theme, time zone, and session timeout from Server Settings until customized in Consortium Settings). **Note:** The "database key" is used to create a consortium-specific database named `ccplus_<database-key-value>`.
```bash
  php artisan ccplus:addconsortium
```
```
   New consortium name?:
     MyConsortium

   Primary email for the consortium?:
     my.email@https://domain.com

   Provide a unique database key for the consortium
     (default creates a random string):
     MyCon1

   Make it active (Y/N) [Y]?:
     Y

  Dropped all tables successfully.
  Migration table created successfully.
  Migrating .....
     .  .  .  .
  Migrated .....
  New database migration completed successfully.
  Seeding .....
     .  .  .  .
  Seeded: .....
  Database successfully seeded.
  Consortium added to global database.
  The initial Administrator account for a new consortium is always created with
  an email address set to "Administrator".

  Enter a password for this Administrator account?:
    MyAdminPass

  New consortium: MyConsortium Successfully Created.
```

**Congratulations!**
You should now be able to connect and log in to the application using the `Administrator` credential for your initial consortium. You can now create users, institutions, and providers through the [web interface](overview.markdown).

### Step 10: Reset Server Administrator
The `ccplus:resetadminpw` command script prompts for and resets the credential for the `ServerAdmin` user. The CC-Plus distribution, and any consortium created with `php artisan ccplus:addconsortium` (as above), is seeded with an initial password for this user (`ChangeMeNow!`), **which should be changed**. The `ServerAdmin` user can create new consortial instances in the system, and can modify all existing consortia and global CC-Plus settings via the application user interface. The `php artisan ccplus:resetadminpw` script can be run any time from the system command line to reset the password across all consortium instances; it is also the only way to update the global credential—the `ServerAdmin` password is not changeable via the application interface.
```bash
php artisan ccplus:resetadminpw
```
```
   Enter a new password for the 'ServerAdmin' user (required)  []:
     some-new-password-string
   Reset all consortia system-wide, including the template [Y]?:
     Y
   ccplus_CON1 Successfully Updated.
   ccplus_con_template Successfully Updated.
```

### Step 11: Update Global Providers
The `ccplus:global-provider-update` command script downloads the current set of report provider settings and definitions from the COUNTER API. The definitions are downloaded, parsed, and loaded into the CC-Plus global database. This script can be run any time post-installation to update/overwrite the global providers. Global providers can also be updated individually from **Platforms** in the **Server** tab of the user interface (accessible for the `ServerAdmin` role).
```bash
php artisan ccplus:global-provider-update
```

### Step 12: Define Harvesting Schedule (Optional)
Automated harvesting for CC-Plus uses the schedule defined in `routes/console.php`. The default setup is configured to automate harvesting for all active consortium instances using a single, common harvester. A pair of dedicated processes are scheduled for each active consortium to create harvests on the nightly schedule (`queueloader`) and to regularly scan (every 10 minutes) for downloaded reports to be processed (`reportprocessor`).

More details on scheduling tasks in Laravel applications can be found at: https://laravel.com

### Step 13: Add Scheduler to System Cron
The default Scheduler configuration expects to be launched on a regular interval (by default, every 10 minutes). If nothing needs to be processed, the scheduler will exit until the next cycle. Add the following line to your system cron configuration to enable unattended harvesting:
```
# Run CC+ Laravel scheduler every 10 minutes
*/10 * * * * root cd /usr/local/CCPlus && /usr/bin/php /usr/local/CCPlus/artisan schedule:run >> /dev/null 2>&1
```

## CC-Plus Artisan Commands
The Laravel environment for CC-Plus includes a set of Console Commands for use at the system level to manage or operate parts of the application. A list of the commands can be displayed via:
```bash
  cd /usr/local/CCPlus;
  php artisan list ccplus
```
Help for the individual commands is also available, for example:
```bash
  cd /usr/local/CCPlus;
  php artisan help ccplus:addconsortium
```
A brief description for each command is below. See the help screen for each command for complete details on arguments and options.
* `ccplus:addconsortium`
  Creates a consortium instance including database definitions and administrator credentials on a CC-Plus host system
* `ccplus:resetadminpw`
  Resets the password for `ServerAdmin` in one or all consortium instances
* `ccplus:global-provider-update`
  Updates the CC-Plus Global Provider definitions to match settings from the Project COUNTER API
* `ccplus:data-archive`
  Exports stored CC-Plus report data, institution/provider configuration, and, optionally, global table data to an importable `.sql` file
* `ccplus:data-purge`
  Removes stored CC-Plus report data from the database
* `ccplus:harvestbatch`
  Command-line submission to batch-process the submission of report harvests
* `ccplus:harvester`
  Intended to run via the Laravel scheduler (by default every 10 minutes), this command scans the jobs queue, issues harvest requests to report providers, and stores/logs the results
* `ccplus:queueloader`
  Intended to run nightly via the Laravel scheduler, this command scans the settings and credentials for all institutions and providers within a consortium and loads requests into the global jobs queue (`globaldb.jobs` table) based on `day_of_month` defined for the platforms
* `ccplus:reportprocessor`
  Intended to run via the Laravel scheduler (by default every 10 minutes), this command scans `/usr/local/stats_reports/*/0_unprocessed` for all active consortia and processes the raw harvested JSON data into the consortium-specific report data tables
* `ccplus:C5test`
  Command for testing raw report data; accepts COUNTER-5/5.1 JSON report data from a file and attempts to validate and store it in the running system

## License
Apache 2.0 License. See [License File](LICENSE) for more information.
