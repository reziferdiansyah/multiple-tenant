<?php

use App\Models\Media;
use App\Models\Portfolio;
use App\Models\PortfolioCategory;

function makeMedia(string $name = 'foto.jpg'): Media
{
    return Media::create(['disk' => 'public', 'file_name' => $name, 'file_path' => "tenants/{$name}", 'mime_type' => 'image/jpeg', 'file_size' => 10]);
}

it('creates a portfolio with category, ordered gallery and seo', function () {
    $tenant = createTenant('Emod Bor', ['portfolio']);
    [$category, $a, $b] = inTenant($tenant, fn () => [
        PortfolioCategory::create(['name' => 'Sumur Bor', 'slug' => 'sumur-bor']),
        makeMedia('a.jpg'),
        makeMedia('b.jpg'),
    ]);

    actingInTenant(ownerOf($tenant), $tenant)->postJson('/api/v1/backoffice/portfolios', [
        'title' => 'Sumur Bor Perumahan Cibinong',
        'category_id' => $category->id,
        'completed_at' => '2026-11-02',
        'gallery' => [['media_id' => $b->id, 'caption' => 'Sesudah'], ['media_id' => $a->id]],
        'status' => 'published',
        'seo' => ['focus_keyword' => 'sumur bor cibinong'],
    ])->assertCreated()
        ->assertJsonPath('data.slug', 'sumur-bor-perumahan-cibinong')
        ->assertJsonPath('data.category.name', 'Sumur Bor')
        ->assertJsonPath('data.gallery.0.media.id', $b->id)
        ->assertJsonPath('data.gallery.0.caption', 'Sesudah')
        ->assertJsonPath('data.seo.focus_keyword', 'sumur bor cibinong');

    asWebsite($tenant)->getJson('/api/v1/public/portfolios/sumur-bor-perumahan-cibinong')
        ->assertOk()
        ->assertJsonCount(2, 'data.gallery')
        ->assertJsonPath('data.category.slug', 'sumur-bor')
        ->assertJsonPath('data.seo.schema.type', 'CreativeWork');

    asWebsite($tenant)->getJson('/api/v1/public/portfolio-categories')
        ->assertOk()->assertJsonPath('data.0.count', 1);
});

it('rejects gallery media and categories of another tenant', function () {
    $tenantA = createTenant('A', ['portfolio']);
    $tenantB = createTenant('B', ['portfolio']);
    [$category, $media] = inTenant($tenantA, fn () => [PortfolioCategory::create(['name' => 'X', 'slug' => 'x']), makeMedia()]);

    actingInTenant(ownerOf($tenantB), $tenantB)->postJson('/api/v1/backoffice/portfolios', [
        'title' => 'Proyek', 'status' => 'draft', 'category_id' => $category->id, 'gallery' => [['media_id' => $media->id]],
    ])->assertJsonValidationErrors(['category_id', 'gallery.0.media_id']);
});

it('filters public portfolios by category and featured flag', function () {
    $tenant = createTenant('Emod Bor', ['portfolio']);
    inTenant($tenant, function () {
        $category = PortfolioCategory::create(['name' => 'Pompa', 'slug' => 'pompa']);
        Portfolio::create(['title' => 'A', 'slug' => 'a', 'status' => 'published', 'is_featured' => true, 'category_id' => $category->id]);
        Portfolio::create(['title' => 'B', 'slug' => 'b', 'status' => 'published']);
        Portfolio::create(['title' => 'C', 'slug' => 'c', 'status' => 'draft', 'is_featured' => true]);
    });

    asWebsite($tenant)->getJson('/api/v1/public/portfolios')->assertJsonCount(2, 'data');
    asWebsite($tenant)->getJson('/api/v1/public/portfolios?featured=1')->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'a');
    asWebsite($tenant)->getJson('/api/v1/public/portfolios?category=pompa')->assertJsonCount(1, 'data');
    asWebsite($tenant)->getJson('/api/v1/public/portfolios/c')->assertNotFound();
});

it('manages categories and keeps portfolios when a category is deleted', function () {
    $tenant = createTenant('Emod Bor', ['portfolio']);
    $owner = ownerOf($tenant);

    $id = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/portfolio-categories', ['name' => 'Sumur Bor'])
        ->assertCreated()->assertJsonPath('data.slug', 'sumur-bor')->json('data.id');
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/portfolio-categories', ['name' => 'Sumur Bor'])
        ->assertJsonValidationErrors('name');

    $portfolio = inTenant($tenant, fn () => Portfolio::create(['title' => 'A', 'slug' => 'a', 'category_id' => $id]));

    actingInTenant($owner, $tenant)->deleteJson("/api/v1/backoffice/portfolio-categories/{$id}")->assertNoContent();
    expect($portfolio->fresh()->category_id)->toBeNull();
});
