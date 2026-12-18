<?php

namespace App\Modules\Cms\Http\Controllers;

use App\Models\PortfolioCategory;

/**
 * @extends CategoryController<PortfolioCategory>
 */
class PortfolioCategoryController extends CategoryController
{
    protected function model(): string
    {
        return PortfolioCategory::class;
    }

    protected function itemsRelation(): string
    {
        return 'portfolios';
    }
}
