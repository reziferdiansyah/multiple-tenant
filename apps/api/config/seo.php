<?php

/*
|--------------------------------------------------------------------------
| SEO
|--------------------------------------------------------------------------
|
| pages: halaman statis website tenant yang SEO-nya diatur lewat page_key.
| robots: pilihan meta robots yang boleh dipilih di Backoffice.
| Batas panjang mengikuti tampilan umum di hasil pencarian Google.
|
*/

return [
    'pages' => [
        'home' => ['name' => 'Beranda', 'path' => '/'],
        'about' => ['name' => 'Tentang Kami', 'path' => '/tentang-kami'],
        'services.index' => ['name' => 'Daftar Layanan', 'path' => '/layanan'],
        'portfolio.index' => ['name' => 'Daftar Portofolio', 'path' => '/portofolio'],
        'articles.index' => ['name' => 'Daftar Artikel', 'path' => '/artikel'],
        'contact' => ['name' => 'Kontak', 'path' => '/kontak'],
    ],

    'robots' => ['index,follow', 'noindex,follow', 'index,nofollow', 'noindex,nofollow'],

    'twitter_cards' => ['summary', 'summary_large_image'],

    'schema_types' => ['Organization', 'LocalBusiness', 'Service', 'Article', 'CreativeWork', 'WebPage'],

    'limits' => [
        'title' => 60,
        'description' => 160,
    ],
];
