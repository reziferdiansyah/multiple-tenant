<?php

use App\Models\Article;
use App\Models\Permission;

it('sanitizes content, computes reading time and syncs tags', function () {
    $tenant = createTenant('Emod Bor', ['articles']);

    $response = actingInTenant(ownerOf($tenant), $tenant)->postJson('/api/v1/backoffice/articles', [
        'title' => 'Tips Merawat Sumur Bor',
        'content' => '<h2>Pembuka</h2><p onclick="x()">Halo <strong>dunia</strong></p><script>alert(1)</script><a href="javascript:alert(1)">klik</a><img src="https://cdn.test/a.jpg" onerror="x()">',
        'tags' => ['Sumur Bor', 'sumur bor', 'Perawatan'],
        'status' => 'draft',
    ])->assertCreated()
        ->assertJsonPath('data.slug', 'tips-merawat-sumur-bor')
        ->assertJsonPath('data.display_status', 'draft')
        ->assertJsonPath('data.reading_minutes', 1)
        ->assertJsonCount(2, 'data.tags');

    $content = $response->json('data.content');
    expect($content)->toContain('<h2>Pembuka</h2>', '<strong>dunia</strong>', 'https://cdn.test/a.jpg')
        ->not->toContain('script', 'onclick', 'onerror', 'javascript:');
});

it('publishes immediately or on schedule and hides scheduled articles publicly', function () {
    $tenant = createTenant('Emod Bor', ['articles']);
    $owner = ownerOf($tenant);

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/articles', ['title' => 'Sekarang', 'status' => 'published'])
        ->assertCreated()->assertJsonPath('data.display_status', 'published');
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/articles', [
        'title' => 'Besok', 'status' => 'published', 'published_at' => now()->addDay()->toIso8601String(),
    ])->assertCreated()->assertJsonPath('data.display_status', 'scheduled');
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/articles', ['title' => 'Draf', 'status' => 'draft'])->assertCreated();

    asWebsite($tenant)->getJson('/api/v1/public/articles')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'sekarang')->assertJsonPath('meta.total', 1);
    asWebsite($tenant)->getJson('/api/v1/public/articles/besok')->assertNotFound();

    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/articles?status=scheduled')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'besok');

    $this->travel(2)->days();
    asWebsite($tenant)->getJson('/api/v1/public/articles/besok')
        ->assertOk()->assertJsonPath('data.seo.schema.type', 'Article');
});

it('lets writers save drafts but not publish', function () {
    $tenant = createTenant('Emod Bor', ['articles']);
    $writer = addMember($tenant, 'staff');
    roleOf($tenant, 'staff')->permissions()->sync(Permission::whereIn('slug', ['articles.view', 'articles.create', 'articles.update'])->pluck('id'));

    actingInTenant($writer, $tenant)->postJson('/api/v1/backoffice/articles', ['title' => 'Draf penulis', 'status' => 'draft'])->assertCreated();
    actingInTenant($writer, $tenant)->postJson('/api/v1/backoffice/articles', ['title' => 'Langsung tayang', 'status' => 'published'])->assertForbidden();

    $article = inTenant($tenant, fn () => Article::where('slug', 'draf-penulis')->firstOrFail());
    actingInTenant($writer, $tenant)->patchJson("/api/v1/backoffice/articles/{$article->id}", ['status' => 'published'])->assertForbidden();
    actingInTenant($writer, $tenant)->patchJson("/api/v1/backoffice/articles/{$article->id}", ['title' => 'Draf penulis (revisi)'])->assertOk();
});

it('filters public articles by tag and category', function () {
    $tenant = createTenant('Emod Bor', ['articles']);
    $owner = ownerOf($tenant);
    $category = actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/article-categories', ['name' => 'Tips'])->json('data.id');

    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/articles', ['title' => 'A', 'status' => 'published', 'tags' => ['Pompa'], 'category_id' => $category]);
    actingInTenant($owner, $tenant)->postJson('/api/v1/backoffice/articles', ['title' => 'B', 'status' => 'published']);

    asWebsite($tenant)->getJson('/api/v1/public/articles?tag=pompa')->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'a');
    asWebsite($tenant)->getJson('/api/v1/public/articles?category=tips')->assertJsonCount(1, 'data');
    asWebsite($tenant)->getJson('/api/v1/public/article-categories')->assertJsonPath('data.0.slug', 'tips');
    actingInTenant($owner, $tenant)->getJson('/api/v1/backoffice/article-tags')->assertJsonPath('data.0.name', 'Pompa');
});
