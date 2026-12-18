<?php

use App\Core\Auth\AuthController;
use App\Core\Auth\ContextController;
use App\Modules\Access\Http\Controllers\MemberController;
use App\Modules\Access\Http\Controllers\PermissionController;
use App\Modules\Access\Http\Controllers\RoleController;
use App\Modules\Admin\Http\Controllers\TenantApiKeyController;
use App\Modules\Admin\Http\Controllers\TenantController;
use App\Modules\Admin\Http\Controllers\TenantDomainController;
use App\Modules\Admin\Http\Controllers\TenantModuleController;
use App\Modules\Admin\Http\Controllers\TenantWebsiteController;
use App\Modules\Cms\Http\Controllers\ArticleCategoryController;
use App\Modules\Cms\Http\Controllers\ArticleController;
use App\Modules\Cms\Http\Controllers\CompanyProfileController;
use App\Modules\Cms\Http\Controllers\MediaController;
use App\Modules\Cms\Http\Controllers\PortfolioCategoryController;
use App\Modules\Cms\Http\Controllers\PortfolioController;
use App\Modules\Cms\Http\Controllers\SeoController;
use App\Modules\Cms\Http\Controllers\ServiceController;
use App\Modules\Dashboard\Http\Controllers\DashboardController;
use App\Modules\Finance\Http\Controllers\AccountController;
use App\Modules\Finance\Http\Controllers\ExpenseController;
use App\Modules\Finance\Http\Controllers\InvoiceController;
use App\Modules\Finance\Http\Controllers\PaymentController;
use App\Modules\Sales\Http\Controllers\CustomerController;
use App\Modules\Sales\Http\Controllers\LeadSourceController;
use App\Modules\Sales\Http\Controllers\ProjectController;
use App\Modules\Sales\Http\Controllers\QuotationController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Backoffice API — /api/v1/backoffice
|--------------------------------------------------------------------------
*/

Route::post('auth/login', [AuthController::class, 'login'])
    ->middleware('throttle:login')
    ->name('auth.login');

Route::middleware(['auth:sanctum', 'user.active', 'throttle:backoffice'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('me', [AuthController::class, 'me'])->name('me');

    /*
    | Super Admin — kelola platform (tanpa tenant context).
    */
    Route::middleware('super-admin')->prefix('admin')->name('admin.')->scopeBindings()->group(function () {
        Route::apiResource('tenants', TenantController::class)->except('destroy');

        Route::get('tenants/{tenant}/domains', [TenantDomainController::class, 'index'])->name('tenants.domains.index');
        Route::post('tenants/{tenant}/domains', [TenantDomainController::class, 'store'])->name('tenants.domains.store');
        Route::post('tenants/{tenant}/domains/{domain}/primary', [TenantDomainController::class, 'makePrimary'])->name('tenants.domains.primary');
        Route::delete('tenants/{tenant}/domains/{domain}', [TenantDomainController::class, 'destroy'])->name('tenants.domains.destroy');

        Route::get('tenants/{tenant}/modules', [TenantModuleController::class, 'index'])->name('tenants.modules.index');
        Route::put('tenants/{tenant}/modules', [TenantModuleController::class, 'update'])->name('tenants.modules.update');

        Route::get('tenants/{tenant}/website', [TenantWebsiteController::class, 'show'])->name('tenants.website.show');
        Route::put('tenants/{tenant}/website', [TenantWebsiteController::class, 'update'])->name('tenants.website.update');
        Route::post('tenants/{tenant}/website/secret', [TenantWebsiteController::class, 'rotateSecret'])->name('tenants.website.secret');
        Route::post('tenants/{tenant}/website/test', [TenantWebsiteController::class, 'test'])->name('tenants.website.test');

        Route::get('tenants/{tenant}/api-keys', [TenantApiKeyController::class, 'index'])->name('tenants.api-keys.index');
        Route::post('tenants/{tenant}/api-keys', [TenantApiKeyController::class, 'store'])->name('tenants.api-keys.store');
        Route::delete('tenants/{tenant}/api-keys/{apiKey}', [TenantApiKeyController::class, 'destroy'])->name('tenants.api-keys.destroy');
    });

    /*
    | Tenant — membutuhkan header X-Tenant-Id (keanggotaan aktif divalidasi).
    | Ability `<resource>.<action>` dicek lewat Gate (modul aktif + permission).
    */
    Route::middleware('tenant')->group(function () {
        Route::get('context', ContextController::class)->name('context');

        Route::get('permissions', PermissionController::class)->middleware('can:roles.view')->name('permissions.index');

        Route::get('members', [MemberController::class, 'index'])->middleware('can:users.view')->name('members.index');
        Route::post('members', [MemberController::class, 'store'])->middleware('can:users.create')->name('members.store');
        Route::get('members/{member}', [MemberController::class, 'show'])->middleware('can:users.view')->whereNumber('member')->name('members.show');
        Route::patch('members/{member}', [MemberController::class, 'update'])->middleware('can:users.update')->whereNumber('member')->name('members.update');
        Route::delete('members/{member}', [MemberController::class, 'destroy'])->middleware('can:users.delete')->whereNumber('member')->name('members.destroy');

        Route::get('roles', [RoleController::class, 'index'])->middleware('can:roles.view')->name('roles.index');
        Route::post('roles', [RoleController::class, 'store'])->middleware('can:roles.create')->name('roles.store');
        Route::get('roles/{role}', [RoleController::class, 'show'])->middleware('can:roles.view')->name('roles.show');
        Route::patch('roles/{role}', [RoleController::class, 'update'])->middleware('can:roles.update')->name('roles.update');
        Route::delete('roles/{role}', [RoleController::class, 'destroy'])->middleware('can:roles.delete')->name('roles.destroy');

        // M2 — Website (CMS & SEO)
        Route::get('media', [MediaController::class, 'index'])->middleware('can:media.view')->name('media.index');
        Route::post('media', [MediaController::class, 'store'])->middleware('can:media.upload')->name('media.store');
        Route::patch('media/{media}', [MediaController::class, 'update'])->middleware('can:media.update')->name('media.update');
        Route::delete('media/{media}', [MediaController::class, 'destroy'])->middleware('can:media.delete')->name('media.destroy');

        Route::get('company-profile', [CompanyProfileController::class, 'show'])->middleware('can:company_profile.view')->name('company-profile.show');
        Route::put('company-profile', [CompanyProfileController::class, 'update'])->middleware('can:company_profile.update')->name('company-profile.update');

        Route::post('services/reorder', [ServiceController::class, 'reorder'])->middleware('can:services.update')->name('services.reorder');
        Route::get('services', [ServiceController::class, 'index'])->middleware('can:services.view')->name('services.index');
        Route::post('services', [ServiceController::class, 'store'])->middleware('can:services.create')->name('services.store');
        Route::get('services/{service}', [ServiceController::class, 'show'])->middleware('can:services.view')->name('services.show');
        Route::patch('services/{service}', [ServiceController::class, 'update'])->middleware('can:services.update')->name('services.update');
        Route::delete('services/{service}', [ServiceController::class, 'destroy'])->middleware('can:services.delete')->name('services.destroy');

        Route::get('portfolio-categories', [PortfolioCategoryController::class, 'index'])->middleware('can:portfolio.view')->name('portfolio-categories.index');
        Route::post('portfolio-categories', [PortfolioCategoryController::class, 'store'])->middleware('can:portfolio.update')->name('portfolio-categories.store');
        Route::patch('portfolio-categories/{category}', [PortfolioCategoryController::class, 'update'])->middleware('can:portfolio.update')->whereNumber('category')->name('portfolio-categories.update');
        Route::delete('portfolio-categories/{category}', [PortfolioCategoryController::class, 'destroy'])->middleware('can:portfolio.update')->whereNumber('category')->name('portfolio-categories.destroy');

        Route::post('portfolios/reorder', [PortfolioController::class, 'reorder'])->middleware('can:portfolio.update')->name('portfolios.reorder');
        Route::get('portfolios', [PortfolioController::class, 'index'])->middleware('can:portfolio.view')->name('portfolios.index');
        Route::post('portfolios', [PortfolioController::class, 'store'])->middleware('can:portfolio.create')->name('portfolios.store');
        Route::get('portfolios/{portfolio}', [PortfolioController::class, 'show'])->middleware('can:portfolio.view')->name('portfolios.show');
        Route::patch('portfolios/{portfolio}', [PortfolioController::class, 'update'])->middleware('can:portfolio.update')->name('portfolios.update');
        Route::delete('portfolios/{portfolio}', [PortfolioController::class, 'destroy'])->middleware('can:portfolio.delete')->name('portfolios.destroy');

        Route::get('article-categories', [ArticleCategoryController::class, 'index'])->middleware('can:articles.view')->name('article-categories.index');
        Route::post('article-categories', [ArticleCategoryController::class, 'store'])->middleware('can:articles.update')->name('article-categories.store');
        Route::patch('article-categories/{category}', [ArticleCategoryController::class, 'update'])->middleware('can:articles.update')->whereNumber('category')->name('article-categories.update');
        Route::delete('article-categories/{category}', [ArticleCategoryController::class, 'destroy'])->middleware('can:articles.update')->whereNumber('category')->name('article-categories.destroy');

        Route::get('article-tags', [ArticleController::class, 'tags'])->middleware('can:articles.view')->name('article-tags.index');
        Route::get('articles', [ArticleController::class, 'index'])->middleware('can:articles.view')->name('articles.index');
        Route::post('articles', [ArticleController::class, 'store'])->middleware('can:articles.create')->name('articles.store');
        Route::get('articles/{article}', [ArticleController::class, 'show'])->middleware('can:articles.view')->name('articles.show');
        Route::patch('articles/{article}', [ArticleController::class, 'update'])->middleware('can:articles.update')->name('articles.update');
        Route::delete('articles/{article}', [ArticleController::class, 'destroy'])->middleware('can:articles.delete')->name('articles.destroy');

        // M4 — Customer & Penjualan
        Route::get('lead-sources', [LeadSourceController::class, 'index'])->middleware('can:customers.view')->name('lead-sources.index');
        Route::post('lead-sources', [LeadSourceController::class, 'store'])->middleware('can:lead_sources.manage')->name('lead-sources.store');
        Route::patch('lead-sources/{leadSource}', [LeadSourceController::class, 'update'])->middleware('can:lead_sources.manage')->name('lead-sources.update');
        Route::delete('lead-sources/{leadSource}', [LeadSourceController::class, 'destroy'])->middleware('can:lead_sources.manage')->name('lead-sources.destroy');

        Route::get('customers', [CustomerController::class, 'index'])->middleware('can:customers.view')->name('customers.index');
        Route::post('customers', [CustomerController::class, 'store'])->middleware('can:customers.create')->name('customers.store');
        Route::get('customers/{customer}', [CustomerController::class, 'show'])->middleware('can:customers.view')->name('customers.show');
        Route::patch('customers/{customer}', [CustomerController::class, 'update'])->middleware('can:customers.update')->name('customers.update');
        Route::delete('customers/{customer}', [CustomerController::class, 'destroy'])->middleware('can:customers.delete')->name('customers.destroy');

        Route::get('quotations', [QuotationController::class, 'index'])->middleware('can:quotations.view')->name('quotations.index');
        Route::post('quotations', [QuotationController::class, 'store'])->middleware('can:quotations.create')->name('quotations.store');
        Route::get('quotations/{quotation}', [QuotationController::class, 'show'])->middleware('can:quotations.view')->name('quotations.show');
        Route::put('quotations/{quotation}', [QuotationController::class, 'update'])->middleware('can:quotations.update')->name('quotations.update');
        Route::delete('quotations/{quotation}', [QuotationController::class, 'destroy'])->middleware('can:quotations.delete')->name('quotations.destroy');
        Route::get('quotations/{quotation}/pdf', [QuotationController::class, 'pdf'])->middleware('can:quotations.view')->name('quotations.pdf');
        Route::post('quotations/{quotation}/send', [QuotationController::class, 'send'])->middleware('can:quotations.update')->name('quotations.send');
        Route::post('quotations/{quotation}/approve', [QuotationController::class, 'approve'])->middleware('can:quotations.approve')->name('quotations.approve');
        Route::post('quotations/{quotation}/reject', [QuotationController::class, 'reject'])->middleware('can:quotations.approve')->name('quotations.reject');
        Route::post('quotations/{quotation}/duplicate', [QuotationController::class, 'duplicate'])->middleware('can:quotations.create')->name('quotations.duplicate');
        Route::post('quotations/{quotation}/convert', [QuotationController::class, 'convert'])->middleware('can:projects.create')->name('quotations.convert');

        Route::get('projects', [ProjectController::class, 'index'])->middleware('can:projects.view')->name('projects.index');
        Route::post('projects', [ProjectController::class, 'store'])->middleware('can:projects.create')->name('projects.store');
        Route::get('projects/{project}', [ProjectController::class, 'show'])->middleware('can:projects.view')->name('projects.show');
        Route::patch('projects/{project}', [ProjectController::class, 'update'])->middleware('can:projects.update')->name('projects.update');
        Route::delete('projects/{project}', [ProjectController::class, 'destroy'])->middleware('can:projects.delete')->name('projects.destroy');

        // M5 — Keuangan & Beranda
        Route::get('dashboard', DashboardController::class)->middleware('can:dashboard.view')->name('dashboard');

        Route::get('accounts', [AccountController::class, 'index'])->name('accounts.index');
        Route::post('accounts', [AccountController::class, 'store'])->middleware('can:accounts.manage')->name('accounts.store');
        Route::patch('accounts/{account}', [AccountController::class, 'update'])->middleware('can:accounts.manage')->name('accounts.update');
        Route::delete('accounts/{account}', [AccountController::class, 'destroy'])->middleware('can:accounts.manage')->name('accounts.destroy');

        Route::get('invoices', [InvoiceController::class, 'index'])->middleware('can:invoices.view')->name('invoices.index');
        Route::post('invoices', [InvoiceController::class, 'store'])->middleware('can:invoices.create')->name('invoices.store');
        Route::get('invoices/{invoice}', [InvoiceController::class, 'show'])->middleware('can:invoices.view')->name('invoices.show');
        Route::put('invoices/{invoice}', [InvoiceController::class, 'update'])->middleware('can:invoices.update')->name('invoices.update');
        Route::delete('invoices/{invoice}', [InvoiceController::class, 'destroy'])->middleware('can:invoices.delete')->name('invoices.destroy');
        Route::get('invoices/{invoice}/pdf', [InvoiceController::class, 'pdf'])->middleware('can:invoices.view')->name('invoices.pdf');
        Route::post('invoices/{invoice}/issue', [InvoiceController::class, 'issue'])->middleware('can:invoices.issue')->name('invoices.issue');
        Route::post('invoices/{invoice}/cancel', [InvoiceController::class, 'cancel'])->middleware('can:invoices.issue')->name('invoices.cancel');

        Route::get('payments', [PaymentController::class, 'index'])->middleware('can:payments.view')->name('payments.index');
        Route::post('payments', [PaymentController::class, 'store'])->middleware('can:payments.create')->name('payments.store');
        Route::delete('payments/{payment}', [PaymentController::class, 'destroy'])->middleware('can:payments.delete')->name('payments.destroy');

        Route::get('expenses', [ExpenseController::class, 'index'])->middleware('can:expenses.view')->name('expenses.index');
        Route::post('expenses', [ExpenseController::class, 'store'])->middleware('can:expenses.create')->name('expenses.store');
        Route::get('expenses/{expense}', [ExpenseController::class, 'show'])->middleware('can:expenses.view')->name('expenses.show');
        Route::patch('expenses/{expense}', [ExpenseController::class, 'update'])->middleware('can:expenses.update')->name('expenses.update');
        Route::delete('expenses/{expense}', [ExpenseController::class, 'destroy'])->middleware('can:expenses.delete')->name('expenses.destroy');

        Route::get('seo/sitemap', [SeoController::class, 'sitemap'])->middleware('can:seo.view')->name('seo.sitemap');
        Route::get('seo/settings', [SeoController::class, 'settings'])->middleware('can:seo.view')->name('seo.settings');
        Route::put('seo/settings', [SeoController::class, 'updateSettings'])->middleware('can:seo.update')->name('seo.settings.update');
        Route::get('seo/pages', [SeoController::class, 'pages'])->middleware('can:seo.view')->name('seo.pages.index');
        Route::get('seo/pages/{pageKey}', [SeoController::class, 'page'])->middleware('can:seo.view')->name('seo.pages.show');
        Route::put('seo/pages/{pageKey}', [SeoController::class, 'updatePage'])->middleware('can:seo.update')->name('seo.pages.update');
    });
});
