<?php

it('saves the company profile and publishes it immediately', function () {
    $tenant = createTenant('Emod Bor', ['company_profile']);

    actingInTenant(ownerOf($tenant), $tenant)->getJson('/api/v1/backoffice/company-profile')
        ->assertOk()->assertJsonPath('data.company_name', 'Emod Bor');

    actingInTenant(ownerOf($tenant), $tenant)->putJson('/api/v1/backoffice/company-profile', [
        'company_name' => 'CV Emod Bor',
        'whatsapp' => '0812-3456-7890',
        'social_links' => ['instagram' => 'https://instagram.com/emodbor', 'facebook' => ''],
        'operating_hours' => [
            'monday' => ['open' => true, 'from' => '08:00', 'to' => '17:00'],
            'sunday' => ['open' => false],
        ],
    ])->assertOk()->assertJsonMissingPath('data.social_links.facebook');

    asWebsite($tenant)->getJson('/api/v1/public/company-profile')
        ->assertOk()
        ->assertJsonPath('data.company_name', 'CV Emod Bor')
        ->assertJsonPath('data.whatsapp_url', 'https://wa.me/6281234567890')
        ->assertJsonPath('data.operating_hours.monday.from', '08:00');
});

it('requires opening hours when a day is open', function () {
    $tenant = createTenant('Emod Bor', ['company_profile']);

    actingInTenant(ownerOf($tenant), $tenant)->putJson('/api/v1/backoffice/company-profile', [
        'company_name' => 'Emod Bor',
        'operating_hours' => ['monday' => ['open' => true]],
    ])->assertJsonValidationErrors(['operating_hours.monday.from', 'operating_hours.monday.to']);
});
