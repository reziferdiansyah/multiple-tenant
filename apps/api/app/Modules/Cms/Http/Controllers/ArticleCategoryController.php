<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Models\ArticleCategory;

/**
 * @extends CategoryController<ArticleCategory>
 */
class ArticleCategoryController extends CategoryController
{
    protected function model(): string
    {
        return ArticleCategory::class;
    }

    protected function itemsRelation(): string
    {
        return 'articles';
    }
}
