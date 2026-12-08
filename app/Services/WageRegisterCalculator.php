<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Client;
use App\Models\Employee;
use App\Models\Wage;
use App\Support\BonusRule;
use Illuminate\Support\Carbon;

class WageRegisterCalculator
{
    private function esic(): EsicCalculator
    {
        return app(EsicCalculator::class);
    }

    public function workingDays(Employee $employee, int $month, int $year): float
    {
        return (float) Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereYear('date', $year)
            ->whereMonth('date', $month)
            ->get()
            ->sum(fn (Attendance $attendance) => match ($attendance->status) {
                'present', 'sunday' => 1,
                default => 0,
            });
    }

    public function usesCurrentRules(int $month, int $year): bool
    {
        return Carbon::create($year, $month, 1)->gte(Carbon::parse(config('magnova.register_rules_from')));
    }

    /**
     * EPF/EDLI wage ceiling in force for each stretch of the month.
     *
     * @return array<int, array{ceiling: float, from: int, to: int, days: int}>
     */
    public function ceilingSegments(int $month, int $year): array
    {
        $daysInMonth = Carbon::create($year, $month, 1)->daysInMonth;
        $changes = collect((array) config('magnova.epf_wage_ceiling_changes'))
            ->sortBy('from')
            ->values();
        $segments = [];

        for ($day = 1; $day <= $daysInMonth; $day++) {
            $date = Carbon::create($year, $month, $day)->toDateString();
            $ceiling = (float) config('magnova.epf_wage_ceiling');

            foreach ($changes as $change) {
                if ($change['from'] <= $date) {
                    $ceiling = (float) $change['ceiling'];
                }
            }

            $last = count($segments) - 1;

            if ($last >= 0 && $segments[$last]['ceiling'] === $ceiling) {
                $segments[$last]['to'] = $day;
                $segments[$last]['days']++;
            } else {
                $segments[] = ['ceiling' => $ceiling, 'from' => $day, 'to' => $day, 'days' => 1];
            }
        }

        return $segments;
    }

    /** Monthly Wage restricted by the EPF ceiling, averaged over the days of the month. */
    public function epfWageBase(float $monthlyWage, int $month, int $year): float
    {
        $daysInMonth = Carbon::create($year, $month, 1)->daysInMonth;

        return collect($this->ceilingSegments($month, $year))
            ->sum(fn (array $segment) => min($monthlyWage, $segment['ceiling']) * $segment['days'])
            / $daysInMonth;
    }

    /** Agency fee heading; null means the register mixes units that use different bases. */
    private function agencyHeading(?bool $serviceChargeOnBasic): string
    {
        return match ($serviceChargeOnBasic) {
            true => 'Agency Fee @3.85% of Monthly Wage (F*0.0385)',
            false => 'Agency Fee @3.85% of Total Gross Salary (K*0.0385)',
            null => 'Agency Fee @3.85% of Monthly Wage (F) or Total Gross Salary (K), as set for the unit',
        };
    }

    /** GST heading; null means the register mixes units that charge GST with units that do not. */
    private function gstHeading(?bool $gstExempt, bool $onServiceChargeToo = false): string
    {
        return match ($gstExempt) {
            true => 'GST (not charged to this unit)',
            false => $onServiceChargeToo ? 'GST @ 18 % ((K+M)*0.18)' : 'GST @ 18 % (K*0.18)',
            null => 'GST @ 18 % (K*0.18), nil for units without GST',
        };
    }

    /**
     * Column headings that depend on the ceilings in force for the month and the unit's service charge and GST settings.
     *
     * @return array<string, string>
     */
    public function headings(int $month, int $year, ?bool $serviceChargeOnBasic = false, ?bool $gstExempt = false, ?int $tenantId = null, ?string $esicUnitMode = null, ?Client $client = null): array
    {
        $agency = $this->agencyHeading($serviceChargeOnBasic);
        $gst = $this->gstHeading($gstExempt, in_array($client?->invoice_layout, Client::GST_ON_SERVICE_CHARGE_LAYOUTS, true));

        if (! $this->usesCurrentRules($month, $year)) {
            return [
                'agency' => $agency,
                'gst' => $gst,
                'epf' => 'EPF @12% of MIN(F, Rs. 15,000)',
                'edli' => 'EDLI and EPF Admin @1% of MIN(F, Rs. 15,000)',
                'esic' => 'ESIC @3.25% of MIN(F, Rs. 21,000)',
                'bonus' => 'Bonus @8.33% of MIN(F, Rs. 21,000)',
                'epf_individual' => 'EPF individual @12% of MIN(F, Rs. 15,000)',
                'esic_individual' => 'ESIC individual @0.75% of MIN(F, Rs. 21,000)',
            ];
        }

        $segments = $this->ceilingSegments($month, $year);
        $monthName = Carbon::create($year, $month, 1)->format('M');
        $ceiling = count($segments) === 1
            ? 'Rs.'.number_format($segments[0]['ceiling'])
            : collect($segments)
                ->map(fn (array $s) => 'Rs.'.number_format($s['ceiling']).' ('.$s['from'].'-'.$s['to'].' '.$monthName.')')
                ->implode(' / ');
        $bonusLimit = 'nil if Monthly Wage above Rs.'.number_format(config('magnova.bonus_eligibility_ceiling')).'/-';
        $esic = $this->esic()->settingsFor($tenantId, $month, $year);
        $esicMode = in_array($esicUnitMode, ['ceiling', 'cutoff'], true)
            ? ($esicUnitMode === 'ceiling' ? 'capped' : 'cutoff')
            : $esic->calculation_mode;
        $esicNote = match ($esicMode) {
            'capped' => 'wages capped at Rs.'.number_format($esic->coverage_ceiling).' - NOT statutory, unit setting',
            'cutoff' => 'nil if wages above Rs.'.number_format($esic->coverage_ceiling).' - NOT statutory, unit setting',
            default => 'covered employees only, on actual wages; see Settings > ESIC',
        };

        return [
            'agency' => $agency,
            'gst' => $gst,
            'epf' => "EPF @12% of Monthly Wage, ceiling {$ceiling}",
            'edli' => "EDLI and EPF Admin Charges @1% of Monthly Wage, ceiling {$ceiling}",
            'esic' => 'ESIC @'.rtrim(rtrim(number_format($esic->employer_rate, 2), '0'), '.')."% of ESIC wages ({$esicNote})",
            'bonus' => $client && $client->bonus_enabled ? BonusRule::forClient($client)->heading() : "Bonus @8.33% of Monthly Wage ({$bonusLimit})",
            'epf_individual' => "EPF individual Contribution @12% of Monthly Wage, ceiling {$ceiling}",
            'esic_individual' => 'ESIC individual Contribution @'.rtrim(rtrim(number_format($esic->employee_rate, 2), '0'), '.')."% of ESIC wages ({$esicNote})",
        ];
    }

    /**
     * Bonus is a per-client choice (type, value, wage limit; see BonusRule): when the unit has it switched off nobody in
     * that unit gets any. $paidDays is needed for the per-day and reduced fixed-per-month types.
     */
    public function bonusFor(float $monthlyWage, int $month, int $year, bool $bonusEnabled, ?Client $client = null, ?float $paidDays = null): float
    {
        $rule = BonusRule::forClient($client, $bonusEnabled);

        // Months before the current register rules keep their own cap logic for the original rule.
        if ($rule->enabled && ! $this->usesCurrentRules($month, $year) && $rule->isOriginal()) {
            return round(min($monthlyWage, config('magnova.bonus_cap')) * config('magnova.bonus_pct') / 100, 2);
        }

        return $rule->amount($monthlyWage, $paidDays, Carbon::create($year, $month, 1)->daysInMonth);
    }

    /**
     * @return array<string, mixed>
     */
    public function row(Employee $employee, ?Wage $wage, int $month, int $year, int $serialNumber): array
    {
        $daysDeployed = $this->workingDays($employee, $month, $year);
        $minimumWage = (float) ($wage->rate_per_day ?? $employee->rate_per_day);
        $monthlyWage = round($daysDeployed * $minimumWage, 2);

        return [
            'serial_number' => $serialNumber,
            'employee_id' => $employee->id,
            'name' => $employee->name,
            'employee_code' => $employee->employee_code,
            'nature_of_deployment' => $employee->designation
                ?: $employee->skillLabel().' Security Guard',
            'days_deployed' => $daysDeployed,
            'minimum_wage' => $minimumWage,
            'monthly_wage' => $monthlyWage,
            ...$this->figures(
                $monthlyWage,
                $month,
                $year,
                (bool) $employee->client?->bonus_enabled,
                (bool) $employee->client?->service_charge_on_basic,
                (bool) $employee->client?->gst_exempt,
                $employee,
                $wage,
                $daysDeployed,
            ),
            'saved' => $wage !== null,
        ];
    }

    /** Every statutory and billing figure derived from one employee's Monthly Wage. */
    /**
     * $employee and $saved let the ESIC rules see the employee's coverage history and a finalised wage's snapshot;
     * without them the figures are those of a new employee.
     *
     * @return array<string, mixed>
     */
    public function figures(float $monthlyWage, int $month, int $year, bool $bonusEnabled, bool $serviceChargeOnBasic = false, bool $gstExempt = false, ?Employee $employee = null, ?Wage $saved = null, ?float $paidDays = null): array
    {
        $current = $this->usesCurrentRules($month, $year);
        // Every amount is kept to the paisa; nothing is rounded to the rupee.
        $precision = 2;
        $esicCeiling = (float) config('magnova.esic_wage_ceiling');

        // An employee marked EPF not applicable (a reliever candidate, for example) has no EPF, EDLI or admin charge.
        $epfBase = $employee?->epf_applicable === false ? 0.0 : $this->epfWageBase($monthlyWage, $month, $year);

        $client = $employee?->client;
        $bonus = $employee?->bonus_applicable === false ? 0.0 : $this->bonusFor($monthlyWage, $month, $year, $bonusEnabled, $client, $paidDays);
        $bonusBilled = BonusRule::forClient($client, $bonusEnabled)->billed;
        $esic = $current ? $this->esic()->calculate($monthlyWage, $month, $year, $employee, $bonus, $saved) : null;
        $epfEmployer = round($epfBase * config('magnova.epf_employee_pct') / 100, $precision);
        $edliAndEpfAdmin = round(
            $epfBase * (config('magnova.epf_admin_pct') + config('magnova.edli_cont_pct')) / 100,
            $precision,
        );
        $esicEmployer = $esic
            ? $esic->employerAmount
            : round(min($monthlyWage, $esicCeiling) * config('magnova.esi_employer_pct') / 100, 2);
        $totalGrossSalary = round($monthlyWage + $epfEmployer + $edliAndEpfAdmin + $esicEmployer + ($bonusBilled ? $bonus : 0.0), $precision);
        $serviceChargeBase = $serviceChargeOnBasic ? $monthlyWage : $totalGrossSalary;
        $agencyFee = round($serviceChargeBase * config('magnova.service_charge_pct') / 100, $precision);
        // The AAD College and Indian Bank Zonal bills charge GST on the taxable value that includes the service charge; others on K only.
        $gstBase = in_array($client?->invoice_layout, Client::GST_ON_SERVICE_CHARGE_LAYOUTS, true) ? $totalGrossSalary + $agencyFee : $totalGrossSalary;
        $gst = $gstExempt ? 0.0 : round(
            $gstBase * (config('magnova.cgst_pct') + config('magnova.sgst_pct')) / 100,
            $precision,
        );
        $totalBillAmount = round($totalGrossSalary + $gst + $agencyFee, $precision);
        $epfEmployee = round($epfBase * config('magnova.epf_employee_pct') / 100, $precision);
        $esicEmployee = $esic
            ? $esic->employeeAmount
            : round(min($monthlyWage, $esicCeiling) * config('magnova.esic_employee_pct') / 100, 2);
        $otherDeduction = 0.0;
        $netPayableSalary = round(
            $monthlyWage + $bonus - $epfEmployee - $esicEmployee - $otherDeduction,
            $precision,
        );

        return [
            'epf_employer' => $epfEmployer,
            'edli_and_epf_admin' => $edliAndEpfAdmin,
            'esic_employer' => $esicEmployer,
            'bonus' => $bonus,
            'total_gross_salary' => $totalGrossSalary,
            'gst' => $gst,
            'agency_fee' => $agencyFee,
            'total_bill_amount' => $totalBillAmount,
            'epf_employee' => $epfEmployee,
            'esic_employee' => $esicEmployee,
            // Rules and decision behind the ESIC figures (null for months before the current rules).
            'esic_result' => $esic,
            'other_deduction' => $otherDeduction,
            'net_payable_salary' => $netPayableSalary,
        ];
    }
}
