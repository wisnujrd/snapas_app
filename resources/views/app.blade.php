<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>@yield('title', 'SnaPas')</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@900&display=swap" rel="stylesheet">

    <link rel="stylesheet" href="{{ asset('assets/css/style.css') }}">
    <script src="{{ asset('assets/js/print.js') }}"></script>
    <script src="{{ asset('assets/js/script.js') }}" defer></script>
</head>
<body>
    <header class="navbar">
        <div class="navbar__inner">
            <a href="{{ url('/') }}" class="navbar__logo">
                <img src="{{ asset('assets/logo.png') }}" alt="SnaPas" width="109" height="80">
            </a>
        </div>
    </header>

    <main class="page @yield('page_class')">
        @yield('content')
    </main>
</body>
</html>