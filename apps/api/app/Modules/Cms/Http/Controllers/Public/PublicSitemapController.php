<?php

namespace App\Modules\Cms\Http\Controllers\Public;

use App\Core\Seo\SitemapBuilder;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/**
 * Sitemap website tenant. JSON untuk website yang membangun sitemap sendiri,
 * XML siap pakai jika Alamat website (canonical_base_url) sudah diisi.
 */
class PublicSitemapController extends Controller
{
    public function __construct(private readonly SitemapBuilder $sitemap) {}

    public function json(): JsonResponse
    {
        return response()->json(['data' => $this->sitemap->entries()]);
    }

    public function xml(): Response
    {
        $entries = array_filter($this->sitemap->entries(), fn (array $entry) => $entry['loc'] !== null);
        abort_if($entries === [], 404, 'Isi Alamat website di menu SEO agar sitemap XML bisa dibuat.');

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($entries as $entry) {
            $xml .= '  <url><loc>'.e((string) $entry['loc']).'</loc>'
                .($entry['lastmod'] ? '<lastmod>'.$entry['lastmod'].'</lastmod>' : '')
                .'</url>'."\n";
        }
        $xml .= '</urlset>'."\n";

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }
}
