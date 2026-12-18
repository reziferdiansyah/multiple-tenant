<?php

use App\Models\SeoMetadata;
use App\Models\SeoSetting;
use App\Models\Service;

it('always returns a complete seo object using global fallbacks', function () {
    $tenant = createTenant('Emod Bor', ['services']);
    inTenant($tenant, function () {
        SeoSetting::create([
            'site_name' => 'Emod Bor', 'default_description' => 'Jasa sumur bor terpercaya.',
            'canonical_base_url' => 'https://emodbor.com',
        ]);
        Service::create(['name' => 'Bor Sumur', 'slug' => 'bor-sumur', 'status' => 'published']);
    });

    asWebsite($tenant)->getJson('/api/v1/public/services/bor-sumur')
        ->assertOk()
        ->assertJsonPath('data.seo.title', 'Bor Sumur | Emod Bor')
        ->assertJsonPath('data.seo.description', 'Jasa sumur bor terpercaya.')
        ->assertJsonPath('data.seo.canonical_url', 'https://emodbor.com/layanan/bor-sumur')
        ->assertJsonPath('data.seo.robots', 'index,follow')
        ->assertJsonPath('data.seo.open_graph.title', 'Bor Sumur | Emod Bor')
        ->assertJsonPath('data.seo.twitter.card', 'summary_large_image')
        ->assertJsonPath('data.seo.schema.type', 'Service');
});

it('prefers custom page seo over defaults', function () {
    $tenant = createTenant('Emod Bor', ['seo']);

    actingInTenant(ownerOf($tenant), $tenant)->putJson('/api/v1/backoffice/seo/pages/about', [
        'meta_title' => 'Tentang Emod Bor', 'meta_description' => 'Sejak 2010.', 'robots' => 'noindex,follow',
    ])->assertOk()->assertJsonPath('data.seo.meta_title', 'Tentang Emod Bor');

    asWebsite($tenant)->getJson('/api/v1/public/seo/pages/about')
        ->assertOk()
        ->assertJsonPath('data.seo.title', 'Tentang Emod Bor')
        ->assertJsonPath('data.seo.robots', 'noindex,follow');

    actingInTenant(ownerOf($tenant), $tenant)->putJson('/api/v1/backoffice/seo/pages/unknown', [])->assertNotFound();
    expect(inTenant($tenant, fn () => SeoMetadata::count()))->toBe(1);
});

it('uses the tenant name as site name when seo settings are empty', function () {
    $tenant = createTenant('Emod Bor');

    asWebsite($tenant)->getJson('/api/v1/public/seo/pages/contact')
        ->assertOk()
        ->assertJsonPath('data.seo.title', 'Kontak | Emod Bor')
        ->assertJsonPath('data.seo.open_graph.site_name', 'Emod Bor');
});

it('validates seo settings', function () {
    $tenant = createTenant('Emod Bor', ['seo']);

    actingInTenant(ownerOf($tenant), $tenant)->putJson('/api/v1/backoffice/seo/settings', [
        'title_separator' => '|', 'default_robots' => 'semua', 'twitter_card' => 'summary', 'canonical_base_url' => 'bukan-url',
    ])->assertJsonValidationErrors(['default_robots', 'canonical_base_url']);
});
