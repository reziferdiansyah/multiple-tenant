@php
    /** @var \App\Models\Invoice $invoice */
    $rupiah = fn ($value) => 'Rp'.number_format((float) $value, 0, ',', '.');
    $number = fn ($value) => rtrim(rtrim(number_format((float) $value, 2, ',', '.'), '0'), ',');
    $date = fn ($value) => $value?->locale('id')->translatedFormat('j F Y');
    $customer = $invoice->customer;
    $paid = (float) $invoice->paid_amount > 0;
    $stamp = match ($invoice->status->value) { 'paid' => 'LUNAS', 'cancelled' => 'DIBATALKAN', 'draft' => 'DRAF', default => null };
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>{{ $invoice->invoice_number }}</title>
<style>
    @page { margin: 36px 40px 48px; }
    * { font-family: DejaVu Sans, sans-serif; }
    body { font-size: 10px; color: #1f2733; line-height: 1.45; }
    table { border-collapse: collapse; width: 100%; }
    .muted { color: #5d6878; }
    .head td { vertical-align: top; }
    .company { font-size: 15px; font-weight: bold; color: #111827; }
    .doc-title { font-size: 20px; font-weight: bold; letter-spacing: 1px; text-align: right; color: #111827; }
    .meta td { padding: 1px 0; }
    .meta .label { color: #5d6878; padding-right: 10px; }
    .rule { border-top: 1.5px solid #111827; margin: 14px 0 12px; }
    .section-label { font-size: 8.5px; text-transform: uppercase; letter-spacing: .8px; color: #5d6878; margin-bottom: 3px; }
    .items th { font-size: 8.5px; text-transform: uppercase; letter-spacing: .6px; color: #5d6878; text-align: left; padding: 6px 6px; border-bottom: 1px solid #111827; }
    .items td { padding: 7px 6px; border-bottom: 1px solid #dfe3e8; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .totals { width: 46%; margin-left: 54%; margin-top: 10px; }
    .totals td { padding: 3px 6px; }
    .totals .grand td { border-top: 1.5px solid #111827; padding-top: 7px; font-size: 12px; font-weight: bold; }
    .notes { margin-top: 22px; }
    .notes p { margin: 0 0 4px; white-space: pre-line; }
    .sign { margin-top: 36px; width: 40%; margin-left: 60%; text-align: center; }
    .sign .space { height: 60px; }
    .stamp { position: absolute; top: 150px; right: 10px; border: 2.5px solid #b42318; color: #b42318; font-size: 22px; font-weight: bold; letter-spacing: 3px; padding: 4px 14px; transform: rotate(-12deg); opacity: .75; }
    .stamp.ok { border-color: #067647; color: #067647; }
    .footer { position: fixed; bottom: -28px; left: 0; right: 0; font-size: 8px; color: #8a94a3; text-align: center; }
</style>
</head>
<body>
<div class="footer">{{ $invoice->invoice_number }} · {{ $companyName }}</div>
@if ($stamp)<div class="stamp {{ $stamp === 'LUNAS' ? 'ok' : '' }}">{{ $stamp }}</div>@endif

<table class="head">
    <tr>
        <td style="width: 60%">
            @if ($logoPath)
                <img src="{{ $logoPath }}" style="max-height: 46px; max-width: 160px; margin-bottom: 6px;" alt="">
            @endif
            <div class="company">{{ $companyName }}</div>
            @if ($profile?->address)<div class="muted">{{ $profile->address }}</div>@endif
            <div class="muted">
                {{ collect([$profile?->phone, $profile?->whatsapp ? 'WA '.$profile->whatsapp : null, $profile?->email])->filter()->implode(' · ') }}
            </div>
        </td>
        <td style="width: 40%">
            <div class="doc-title">INVOICE</div>
            <table class="meta" style="width: auto; margin-left: auto; margin-top: 6px;">
                <tr><td class="label">Nomor</td><td><strong>{{ $invoice->invoice_number }}</strong></td></tr>
                <tr><td class="label">Tanggal</td><td>{{ $date($invoice->invoice_date) }}</td></tr>
                @if ($invoice->due_date)
                    <tr><td class="label">Jatuh tempo</td><td><strong>{{ $date($invoice->due_date) }}</strong></td></tr>
                @endif
            </table>
        </td>
    </tr>
</table>

<div class="rule"></div>

<table>
    <tr>
        <td style="width: 55%; vertical-align: top;">
            <div class="section-label">Kepada</div>
            <strong>{{ $customer->name }}</strong>
            @if ($customer->company_name)<div>{{ $customer->company_name }}</div>@endif
            @if ($customer->address)<div class="muted">{{ $customer->address }}</div>@endif
            <div class="muted">{{ collect([$customer->phone ?? $customer->whatsapp, $customer->email])->filter()->implode(' · ') }}</div>
        </td>
        <td style="width: 45%; vertical-align: top;">
            <div class="section-label">Perihal</div>
            <strong>{{ $invoice->title }}</strong>
            @if ($invoice->project)<div class="muted">Proyek {{ $invoice->project->project_number }} · {{ $invoice->project->name }}</div>@endif
        </td>
    </tr>
</table>

<table class="items" style="margin-top: 16px;">
    <thead>
        <tr>
            <th style="width: 4%">No</th>
            <th>Uraian</th>
            <th class="num" style="width: 11%">Jumlah</th>
            <th style="width: 9%">Satuan</th>
            <th class="num" style="width: 17%">Harga satuan</th>
            <th class="num" style="width: 17%">Subtotal</th>
        </tr>
    </thead>
    <tbody>
        @foreach ($invoice->items as $item)
            <tr>
                <td>{{ $loop->iteration }}</td>
                <td>{{ $item->description }}</td>
                <td class="num">{{ $number($item->quantity) }}</td>
                <td>{{ $item->unit }}</td>
                <td class="num">{{ $rupiah($item->unit_price) }}</td>
                <td class="num">{{ $rupiah($item->subtotal) }}</td>
            </tr>
        @endforeach
    </tbody>
</table>

<table class="totals">
    <tr><td>Subtotal</td><td class="num">{{ $rupiah($invoice->subtotal) }}</td></tr>
    @if ((float) $invoice->discount_amount > 0)
        <tr>
            <td>Diskon{{ $invoice->discount_type->value === 'percent' ? ' ('.$number($invoice->discount_value).'%)' : '' }}</td>
            <td class="num">-{{ $rupiah($invoice->discount_amount) }}</td>
        </tr>
    @endif
    @if ($invoice->tax_rate !== null)
        <tr><td>Pajak ({{ $number($invoice->tax_rate) }}%)</td><td class="num">{{ $rupiah($invoice->tax_amount) }}</td></tr>
    @endif
    <tr class="grand"><td>Total</td><td class="num">{{ $rupiah($invoice->total) }}</td></tr>
    @if ($paid)
        <tr><td>Sudah dibayar</td><td class="num">-{{ $rupiah($invoice->paid_amount) }}</td></tr>
        <tr class="grand"><td>Sisa tagihan</td><td class="num">{{ $rupiah($invoice->balance()) }}</td></tr>
    @endif
</table>

@if ($invoice->notes || $invoice->terms)
    <div class="notes">
        @if ($invoice->notes)
            <div class="section-label">Catatan</div>
            <p>{{ $invoice->notes }}</p>
        @endif
        @if ($invoice->terms)
            <div class="section-label" style="margin-top: 10px;">Cara pembayaran</div>
            <p>{{ $invoice->terms }}</p>
        @endif
    </div>
@endif

<div class="sign">
    <div>Hormat kami,</div>
    <div class="space"></div>
    <div><strong>{{ $companyName }}</strong></div>
</div>
</body>
</html>
