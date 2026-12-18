<?php

namespace App\Core\Audit;

use Illuminate\Database\Eloquent\Model;

/**
 * Mencatat create, update, dan delete model ke audit_logs.
 * Hanya field yang berubah yang disimpan; atribut sensitif dan hidden dibuang.
 *
 * @mixin Model
 */
trait Auditable
{
    public static function bootAuditable(): void
    {
        static::created(function (Model $model): void {
            app(AuditLogger::class)->log('created', $model, new: $model->getAttributes());
        });

        static::updated(function (Model $model): void {
            $changes = $model->getChanges();
            unset($changes['updated_at']);

            if ($changes === []) {
                return;
            }

            $old = array_intersect_key($model->getRawOriginal(), $changes);
            app(AuditLogger::class)->log('updated', $model, $old, $changes);
        });

        static::deleted(function (Model $model): void {
            app(AuditLogger::class)->log('deleted', $model, old: $model->getRawOriginal());
        });
    }
}
