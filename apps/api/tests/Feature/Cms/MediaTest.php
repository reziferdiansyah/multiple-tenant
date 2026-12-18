<?php

use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

beforeEach(function () {
    Storage::fake('public');
    Storage::fake('private');
});

it('uploads images into the tenant folder with dimensions', function () {
    $tenant = createTenant('Emod Bor');

    $response = actingInTenant(ownerOf($tenant), $tenant)
        ->post('/api/v1/backoffice/media', ['files' => [UploadedFile::fake()->image('sumur.jpg', 1200, 800)]], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.0.width', 1200)
        ->assertJsonPath('data.0.is_image', true);

    $media = Media::withoutGlobalScopes()->findOrFail($response->json('data.0.id'));

    expect($media->tenant_id)->toBe($tenant->id)
        ->and($media->file_path)->toStartWith("tenants/{$tenant->id}/");
    Storage::disk('public')->assertExists($media->file_path);
});

it('rejects svg and other unsupported files', function () {
    $tenant = createTenant();

    actingInTenant(ownerOf($tenant), $tenant)
        ->post('/api/v1/backoffice/media', ['files' => [UploadedFile::fake()->create('logo.svg', 10, 'image/svg+xml')]], ['Accept' => 'application/json'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('files.0');
});

it('isolates media between tenants', function () {
    $tenantA = createTenant('A');
    $tenantB = createTenant('B', ['company_profile']);
    $mediaA = inTenant($tenantA, fn () => Media::create([
        'disk' => 'public', 'file_name' => 'a.jpg', 'file_path' => 'tenants/a.jpg', 'mime_type' => 'image/jpeg', 'file_size' => 10,
    ]));

    actingInTenant(ownerOf($tenantB), $tenantB)->getJson('/api/v1/backoffice/media')
        ->assertOk()->assertJsonCount(0, 'data');
    actingInTenant(ownerOf($tenantB), $tenantB)->patchJson("/api/v1/backoffice/media/{$mediaA->id}", ['alt_text' => 'x'])
        ->assertNotFound();
    actingInTenant(ownerOf($tenantB), $tenantB)->deleteJson("/api/v1/backoffice/media/{$mediaA->id}")
        ->assertNotFound();

    // Media tenant lain juga tidak boleh dipakai di konten.
    actingInTenant(ownerOf($tenantB), $tenantB)
        ->putJson('/api/v1/backoffice/company-profile', ['company_name' => 'B', 'logo_media_id' => $mediaA->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('logo_media_id');
});

it('serves private files only through a valid signed url', function () {
    $tenant = createTenant();
    Storage::disk('private')->put('tenants/1/bukti.pdf', 'PDF');
    $media = inTenant($tenant, fn () => Media::create([
        'disk' => 'private', 'file_name' => 'bukti.pdf', 'file_path' => 'tenants/1/bukti.pdf', 'mime_type' => 'application/pdf', 'file_size' => 3,
    ]));

    $this->get("/api/v1/files/{$media->id}")->assertForbidden();
    $this->get($media->url())->assertOk();
    $this->get(URL::temporarySignedRoute('files.show', now()->subMinute(), ['media' => $media->id]))->assertForbidden();
});
