<?php

use App\Models\Article;
use App\Models\Portfolio;
use App\Models\SeoMetadata;
use App\Models\SeoSetting;
use App\Models\Service;

it('lists static pages of enabled modules and live content only', function () {
    $tenant = createTenant('Emod Bor', ['services', 'articles']);
    inTenant($tenant, function () {
        SeoSetting::create(['canonical_base_url' => 'https://emodbor.com/']);
        Service::create(['name' => 'Bor', 'slug' => 'bor', 'status' => 'published']);
        Service::create(['name' => 'Draf', 'slug' => 'draf', 'status' => 'draft']);
        $hidden = Service::create(['name' => 'Rahasia', 'slug' => 'rahasia', 'status' => 'published']);
        $hidden->saveSeo(['robots' => 'noindex,follow']);
        Portfolio::create(['title' => 'P', 'slug' => 'p', 'status' => 'published']);
        Article::create(['title' => 'Live', 'slug' => 'live', 'status' => 'published', 'published_at' => now()->subHour()]);
        Article::create(['title' => 'Nanti', 'slug' => 'nanti', 'status' => 'published', 'published_at' => now()->addDay()]);
        SeoMetadata::create(['page_key' => 'contact', 'robots' => 'noindex,nofollow']);
    });

    $paths = collect(asWebsite($tenant)->getJson('/api/v1/public/sitemap')->assertOk()->json('data'))->pluck('path');

    expect($paths->all())->toBe(['/', '/tentang-kami', '/layanan', '/artikel', '/layanan/bor', '/artikel/live']);

    asWebsite($tenant)->get('/api/v1/public/sitemap.xml')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/xml; charset=UTF-8')
        ->assertSee('<loc>https://emodbor.com/layanan/bor</loc>', false);
});

it('needs a website address for the xml sitemap', function () {
    $tenant = createTenant('Emod Bor');

    asWebsite($tenant)->getJson('/api/v1/public/sitemap.xml')->assertNotFound();
    asWebsite($tenant)->getJson('/api/v1/public/sitemap')->assertOk()->assertJsonPath('data.0.loc', null);
});
