<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Core\Media\MediaStorage;
use App\Http\Controllers\Controller;
use App\Models\Media;
use App\Modules\Cms\Http\Resources\MediaResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * Pustaka media tenant aktif ({media} di-scope oleh BelongsToTenant).
 */
class MediaController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('search'));
        $type = $request->query('type');

        $media = Media::query()
            ->where('disk', Media::PUBLIC_DISK)
            ->when($search !== '', fn ($query) => $query->where(fn ($q) => $q
                ->where('file_name', 'like', "%{$search}%")
                ->orWhere('alt_text', 'like', "%{$search}%")))
            ->when($type === 'image', fn ($query) => $query->where('mime_type', 'like', 'image/%'))
            ->when($type === 'document', fn ($query) => $query->where('mime_type', 'not like', 'image/%'))
            ->latest('id')
            ->paginate(min((int) $request->query('per_page', 40), 100));

        return MediaResource::collection($media);
    }

    public function store(Request $request, MediaStorage $storage): JsonResponse
    {
        $request->validate([
            'files' => ['required', 'array', 'min:1', 'max:20'],
            'files.*' => ['file', 'mimes:'.implode(',', MediaStorage::ALLOWED_EXTENSIONS), 'max:'.MediaStorage::MAX_KILOBYTES],
        ], [
            'files.*.mimes' => 'Format file tidak didukung. Gunakan JPG, PNG, WEBP, GIF, ICO, atau PDF.',
            'files.*.max' => 'Ukuran file maksimal 10 MB.',
        ]);

        $media = collect($request->file('files'))
            ->map(fn ($file) => $storage->store($file, Media::PUBLIC_DISK, $request->user()?->id));

        return MediaResource::collection($media)->response()->setStatusCode(201);
    }

    public function update(Request $request, Media $media): MediaResource
    {
        $data = $request->validate(['alt_text' => ['nullable', 'string', 'max:255']]);
        $media->update($data);

        return new MediaResource($media);
    }

    public function destroy(Media $media): Response
    {
        // Soft delete: file fisik tetap ada agar konten lama tidak rusak mendadak.
        $media->delete();

        return response()->noContent();
    }
}
