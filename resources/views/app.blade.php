<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>CCPLUS Dev</title>

    <link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
    <link rel="icon" type="image/png" href="/assets/images/apple-touch-icon.png">
    <link rel="manifest" href="/site.webmanifest">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Dev">
    <meta name="theme-color" content="#1976d2">

    @php
      try {
          $ccplusConfig = [
              'default_locale' => \App\Models\GlobalSetting::where('name', 'default_locale')->value('value') ?? 'en',
              'time_zone'      => \App\Models\GlobalSetting::where('name', 'time_zone')->value('value') ?? config('app.timezone', 'UTC'),
              'theme'          => 'light',
          ];
      } catch (\Throwable $e) {
          $ccplusConfig = [
              'default_locale' => 'en',
              'time_zone'      => config('app.timezone', 'UTC'),
              'theme'          => 'light',
          ];
      }
    @endphp
    <script id="ccplus-config" type="application/json">@json($ccplusConfig)</script>

    <!-- 
      All typography layouts, theme maps, icon vectors, and style sheets 
      compile smoothly out of this singular application entry pipeline hook.
    -->
    {{ Vite::useBuildDirectory('')->withEntryPoints(['resources/js/app.js']) }}
</head>
<body>
    <div id="app"></div>
</body>
</html>
