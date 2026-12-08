<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Services\InvoiceRefresher;
use App\Support\BonusRule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ClientController extends Controller
{
    public function index(Request $request): Response
    {
        $search = $request->string('search')->toString();
        $status = in_array($request->input('status'), ['active', 'inactive'], true) ? $request->input('status') : '';

        $clients = Client::query()
            ->withCount('employees')
            ->when($search, fn ($q) => $q->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('unit_label', 'like', "%{$search}%")
                ->orWhere('address', 'like', "%{$search}%")
                ->orWhere('gstin', 'like', "%{$search}%")
                ->orWhere('contact_person', 'like', "%{$search}%")
                ->orWhere('contact_phone', 'like', "%{$search}%")))
            ->when($status !== '', fn ($q) => $q->where('active', $status === 'active'))
            ->orderBy('name')
            ->get();

        return Inertia::render('clients/index', [
            'clients' => $clients,
            'search' => $search,
            'status' => $status,
            'loaded_client_id' => $request->user()->loadedClient()?->id,
            'regenerate' => session('regenerate'),
        ]);
    }

    /** Switch this client ON: Guards, Attendance, Payroll, Invoices and Payslips show only it from now on. */
    public function load(Request $request, Client $client): RedirectResponse
    {
        $user = $request->user();
        $user->loaded_client_id = $client->id;
        $user->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => "{$client->name} is loaded. The menus now show this client."]);

        return back();
    }

    public function create(): Response
    {
        return Inertia::render('clients/form');
    }

    public function store(Request $request): RedirectResponse
    {
        Client::create($this->validated($request));

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Client created.']);

        return to_route('clients.index');
    }

    public function edit(Client $client): Response
    {
        return Inertia::render('clients/form', [
            'client' => $client,
        ]);
    }

    public function update(Request $request, Client $client, InvoiceRefresher $refresher): RedirectResponse
    {
        $client->update($this->validated($request));

        Inertia::flash('toast', ['type' => 'success', 'message' => $client->wasChanged('esic_unit_mode')
            ? 'Client updated. The ESIC setting applies to wages saved from now on; save the wages again for any month you want recalculated.'
            : 'Client updated.']);

        $redirect = to_route('clients.index');
        $settingsChanged = $client->wasChanged(['bonus_enabled', 'bonus_type', 'bonus_value', 'bonus_prorate', 'bonus_limit_mode', 'bonus_ceiling', 'bonus_value_above', 'bonus_billed', 'bonus_in_esic', 'service_charge_on_basic', 'gst_exempt']);
        $drafts = $settingsChanged ? $refresher->draftInvoiceCount($client) : 0;

        // Ask before recalculating: the page shows a Yes/No question for this unit's draft invoices.
        return $drafts > 0
            ? $redirect->with('regenerate', ['client_id' => $client->id, 'name' => $client->name, 'count' => $drafts])
            : $redirect;
    }

    public function regenerateInvoices(Client $client, InvoiceRefresher $refresher): RedirectResponse
    {
        $count = $refresher->refreshDrafts($client);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $count === 1 ? '1 draft invoice regenerated.' : "{$count} draft invoices regenerated.",
        ]);

        return to_route('clients.index');
    }

    public function destroy(Client $client): RedirectResponse
    {
        $client->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Client archived.']);

        return to_route('clients.index');
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $request->merge([
            'active' => $request->boolean('active'),
            'bonus_enabled' => $request->boolean('bonus_enabled'),
            'bonus_prorate' => $request->boolean('bonus_prorate'),
            // Unticked boxes send nothing, so the form adds bonus_form; without it the invoice default (billed) stays.
            'bonus_billed' => $request->has('bonus_form') ? $request->boolean('bonus_billed') : true,
            // The form sends follow / yes / no; null means follow the ESIC settings.
            'bonus_in_esic' => match ($request->input('bonus_in_esic')) {
                'yes' => true, 'no' => false, default => null
            },
            'service_charge_on_basic' => $request->boolean('service_charge_on_basic'),
            'gst_exempt' => $request->boolean('gst_exempt'),
            'esic_unit_mode' => $request->input('esic_unit_mode', 'statutory') ?: 'statutory',
            'billing_from_month' => $request->input('billing_from_month') ?: 'same',
            'billing_to_month' => $request->input('billing_to_month') ?: 'same',
            'invoice_layout' => $request->input('invoice_layout') ?: 'standard',
        ]);

        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'unit_label' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'gstin' => ['nullable', 'string', 'max:20'],
            'sac_code' => ['nullable', 'string', 'max:20'],
            'gemc_no' => ['nullable', 'string', 'max:255'],
            'billing_name' => ['nullable', 'string', 'max:255'],
            'billing_address' => ['nullable', 'string'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'contact_phone' => ['nullable', 'string', 'max:20'],
            'contact_email' => ['nullable', 'email', 'max:255'],
            'active' => ['boolean'],
            'bonus_enabled' => ['boolean'],
            'bonus_type' => ['nullable', Rule::in(BonusRule::TYPES)],
            'bonus_value' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'bonus_prorate' => ['boolean'],
            'bonus_limit_mode' => ['nullable', Rule::in(BonusRule::LIMITS)],
            'bonus_ceiling' => ['nullable', 'numeric', 'min:0', 'max:10000000'],
            'bonus_value_above' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'bonus_billed' => ['boolean'],
            'bonus_in_esic' => ['nullable', 'boolean'],
            'service_charge_on_basic' => ['boolean'],
            'gst_exempt' => ['boolean'],
            'esic_unit_mode' => ['required', Rule::in(Client::ESIC_UNIT_MODES)],
            'billing_from_day' => ['nullable', 'integer', 'between:1,31', 'required_with:billing_to_day'],
            'billing_from_month' => ['nullable', Rule::in(['previous', 'same'])],
            'billing_to_day' => ['nullable', 'integer', 'between:1,31', 'required_with:billing_from_day'],
            'billing_to_month' => ['nullable', Rule::in(['same', 'next'])],
            'invoice_layout' => ['nullable', Rule::in(Client::INVOICE_LAYOUTS)],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'bank_branch' => ['nullable', 'string', 'max:255'],
            'bank_account_no' => ['nullable', 'string', 'max:50'],
            'bank_ifsc' => ['nullable', 'string', 'max:20'],
            'bank_account_type' => ['nullable', 'string', 'max:20'],
            'payroll_profile' => ['sometimes', Rule::in(Client::PAYROLL_PROFILES)],
            'principal_employer_name' => [Rule::requiredIf($request->input('payroll_profile') === 'contract_labour'), 'nullable', 'string', 'max:255'],
            'principal_employer_address' => ['nullable', 'string', 'max:1000'],
            'principal_employer_gstin' => ['nullable', 'string', 'max:20'],
            'contract_start' => ['nullable', 'date'],
            'contract_end' => ['nullable', 'date', 'after_or_equal:contract_start'],
            'register_contractor_address' => ['nullable', 'string', 'max:1000'],
            'buyer_order_no' => ['nullable', 'string', 'max:100'],
            'buyer_order_date' => ['nullable', 'date'],
        ]);
    }
}
