<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Client;
use App\Models\DesignationSacCode;
use App\Models\Employee;
use App\Models\User;
use App\Models\Wage;
use App\Services\EcrExportService;
use App\Services\InvoiceCalculator;
use App\Services\PdfExportService;
use App\Services\WageCalculator;
use App\Services\WageRegisterCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EmployeeFlagsAndClientBankTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Client $client;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->user->tenant->update(['name' => 'Magnova Consulting Pvt. Ltd.', 'contact_phone' => '7008960018', 'bank_name' => 'Union Bank of India', 'bank_account_no' => '725805010000113', 'bank_ifsc' => 'UBIN0572586', 'bank_branch' => 'SAHID NAGAR']);
        $this->client = Client::create(['tenant_id' => $this->user->tenant_id, 'name' => 'Passport unit', 'active' => true, 'bonus_enabled' => true]);
    }

    /** @param array<string, mixed> $extra */
    private function guard(string $code, int $rate, int $days, array $extra = []): Employee
    {
        $employee = Employee::create([
            'tenant_id' => $this->user->tenant_id, 'client_id' => $this->client->id, 'employee_code' => $code, 'name' => $code, 'gender' => 'male',
            'skill_category' => 'unskilled', 'designation' => 'SG', 'rate_per_day' => $rate, 'status' => 'active',
        ] + $extra);
        foreach (range(1, $days) as $day) {
            Attendance::create(['tenant_id' => $this->user->tenant_id, 'employee_id' => $employee->id, 'date' => sprintf('2026-10-%02d', $day), 'status' => 'present']);
        }
        app(WageCalculator::class)->calculateForEmployee($employee, 10, 2026);

        return $employee;
    }

    private function figures(Employee $employee, float $wage): array
    {
        return app(WageRegisterCalculator::class)->figures($wage, 10, 2026, true, false, false, $employee->load('client'), null, 1);
    }

    public function test_everyone_keeps_epf_and_bonus_unless_the_boxes_are_unticked(): void
    {
        $normal = $this->guard('N1', 933, 22);

        $normal = $normal->fresh();
        $this->assertTrue($normal->epf_applicable && $normal->bonus_applicable);
        $f = $this->figures($normal, 20526);
        $this->assertEqualsWithDelta(2463.12, $f['epf_employer'], 0.001, 'EPF 12%');
        $this->assertEqualsWithDelta(205.26, $f['edli_and_epf_admin'], 0.001);
        $this->assertEqualsWithDelta(1709.82, $f['bonus'], 0.01, 'bonus 8.33%');
    }

    public function test_a_reliever_candidate_has_no_epf_esic_or_bonus(): void
    {
        // Row 4 of the Passport register: 15 days at 1,024, no EPF, ESIC or bonus.
        $reliever = $this->guard('R4', 1024, 15, ['epf_applicable' => false, 'bonus_applicable' => false, 'esic_applicable' => false]);
        $f = $this->figures($reliever, 15360);

        $this->assertSame(0.0, $f['epf_employer']);
        $this->assertSame(0.0, $f['edli_and_epf_admin']);
        $this->assertSame(0.0, $f['epf_employee']);
        $this->assertSame(0.0, $f['esic_employer']);
        $this->assertSame(0.0, $f['esic_employee']);
        $this->assertSame(0.0, $f['bonus']);
        $this->assertEqualsWithDelta(15360.0, $f['total_gross_salary'], 0.001);
        $this->assertEqualsWithDelta(15360.0, $f['net_payable_salary'], 0.001);
    }

    public function test_bonus_only_when_just_the_epf_and_esic_boxes_are_unticked(): void
    {
        // Row 10: 3 days at 933, no EPF and ESIC, bonus only.
        $reliever = $this->guard('R10', 933, 3, ['epf_applicable' => false, 'esic_applicable' => false]);
        $f = $this->figures($reliever, 2799);

        $this->assertSame(0.0, $f['epf_employer']);
        $this->assertSame(0.0, $f['esic_employer']);
        $this->assertEqualsWithDelta(233.16, $f['bonus'], 0.01);
        $this->assertEqualsWithDelta(2799 + 233.16, $f['total_gross_salary'], 0.01);
    }

    public function test_the_invoice_leaves_out_the_flagged_employees_epf_and_bonus(): void
    {
        $this->guard('N1', 933, 22);
        $this->guard('R4', 1024, 15, ['epf_applicable' => false, 'bonus_applicable' => false, 'esic_applicable' => false]);
        $invoice = app(InvoiceCalculator::class)->generateForClient($this->client, 10, 2026, 'MCPL/26-27/1');

        $this->assertEqualsWithDelta(2463.12, (float) $invoice->epf_employer, 0.01, 'only the normal guard');
        $this->assertEqualsWithDelta(205.26, (float) $invoice->epf_admin + (float) $invoice->edli_cont, 0.01);
        $this->assertEqualsWithDelta(20526 + 15360 + 2463.12 + 205.26 + 667.1 + 1709.82, (float) $invoice->taxable_value, 1.0);
    }

    public function test_the_ecr_file_leaves_out_employees_without_epf(): void
    {
        $this->guard('N1', 933, 22, ['uan' => '100000000001']);
        $this->guard('R4', 1024, 15, ['uan' => '100000000002', 'epf_applicable' => false]);

        $lines = array_filter(explode("\r\n", app(EcrExportService::class)->generateForTenant($this->user->tenant_id, 10, 2026)));

        $this->assertCount(1, $lines);
        $this->assertStringContainsString('100000000001', reset($lines));
        $this->assertSame(2, Wage::count(), 'the reliever still has a saved wage');
    }

    public function test_the_employee_form_saves_the_boxes_and_leaves_them_alone_without_the_marker(): void
    {
        $employee = $this->guard('N1', 933, 22);
        $payload = ['client_id' => $this->client->id, 'name' => 'N1', 'skill_category' => 'unskilled', 'rate_per_day' => 933, 'status' => 'active', 'designation' => 'SG'];
        DesignationSacCode::create(['tenant_id' => $this->user->tenant_id, 'designation' => 'SG', 'sac_code' => '998525']);

        $this->actingAs($this->user)->put(route('employees.update', $employee), $payload + ['pay_flags_form' => 1, 'bonus_applicable' => 1])->assertSessionHasNoErrors();
        $employee->refresh();
        $this->assertFalse($employee->epf_applicable);
        $this->assertTrue($employee->bonus_applicable);

        $this->actingAs($this->user)->put(route('employees.update', $employee), $payload)->assertSessionHasNoErrors();
        $this->assertFalse($employee->fresh()->epf_applicable, 'no marker: unchanged');
    }

    public function test_a_client_prints_its_own_bank_block_or_falls_back_to_the_company(): void
    {
        $company = $this->client->bankDetails();
        $this->assertSame('Union Bank of India', $company['name']);
        $this->assertSame('725805010000113', $company['account_no']);

        $this->client->update(['bank_name' => 'INDIAN BANK', 'bank_branch' => 'M T MARG', 'bank_account_no' => '8075210402', 'bank_ifsc' => 'IDIB000M154', 'bank_account_type' => 'CA']);
        $own = $this->client->fresh()->bankDetails();
        $this->assertSame(['INDIAN BANK', 'M T MARG', '8075210402', 'IDIB000M154', 'CA'], [$own['name'], $own['branch'], $own['account_no'], $own['ifsc'], $own['type']]);

        // Only a bank name without an account number is not an override.
        $this->client->update(['bank_account_no' => null]);
        $this->assertSame('Union Bank of India', $this->client->fresh()->bankDetails()['name']);
    }

    public function test_every_invoice_design_prints_the_clients_own_bank_and_the_email(): void
    {
        $this->guard('N1', 933, 22);
        $this->client->update(['bank_name' => 'INDIAN BANK', 'bank_branch' => 'M T MARG', 'bank_account_no' => '8075210402', 'bank_ifsc' => 'IDIB000M154', 'bank_account_type' => 'CA']);
        $invoice = app(InvoiceCalculator::class)->generateForClient($this->client, 10, 2026, 'MCPL/26-27/1');
        $service = app(PdfExportService::class);

        foreach (['invoice' => 'standard', 'invoice-aad' => 'aad_college', 'invoice-zonal' => 'indian_bank_zonal', 'invoice-akashvani' => 'akashvani'] as $view => $layout) {
            $this->client->update(['invoice_layout' => $layout]);
            $invoice = $invoice->fresh()->loadMissing('client', 'lineItems.employee', 'tenant');
            $html = view('pdf.'.$view, [
                'invoice' => $invoice, 'dutySummary' => $service->dutySummary($invoice), 'epfLines' => $service->epfLines($invoice), 'bonus' => 0,
                'amountInWords' => 'Words', 'logoDataUri' => null,
            ])->render();

            $this->assertStringContainsString('8075210402', $html, $view);
            $this->assertStringContainsString('IDIB000M154', $html, $view);
            $this->assertStringContainsString('INDIAN BANK', $html, $view);
            $this->assertStringNotContainsString('725805010000113', $html, "{$view} must not print the company account");
            $this->assertStringContainsString('magnovahr@gmail.com', $html, "{$view} carries the email");
        }
    }

    public function test_the_client_form_saves_the_bank_block(): void
    {
        $this->actingAs($this->user)->put(route('clients.update', $this->client), [
            'name' => 'Passport unit', 'bank_name' => 'INDIAN BANK', 'bank_account_no' => '8075210402', 'bank_ifsc' => 'IDIB000M154', 'bank_account_type' => 'CA',
        ])->assertSessionHasNoErrors();

        $this->assertSame('8075210402', $this->client->fresh()->bank_account_no);
        $this->assertSame('CA', $this->client->fresh()->bank_account_type);
    }
}
