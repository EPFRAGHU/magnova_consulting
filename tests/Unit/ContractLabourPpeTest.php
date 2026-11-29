<?php

namespace Tests\Unit;

use App\Services\ContractLabourCalculator;
use Tests\TestCase;

/**
 * Balmer Lawrie's October 2026 Wages sheet charges PPE: IF(G>=26, 750, 750/26 x G). The rows below are copied from
 * that workbook (rate, paid days, overtime hours and every figure it calculates) and the calculator must reproduce them.
 */
class ContractLabourPpeTest extends TestCase
{
    /** @var array<string, array{0: int, 1: int, 2: int, 3: array<string, float>}> name => [rate, paid days, overtime hours, expected figures] */
    private const OCTOBER_ROWS = [
        'RAMESH MOHAPATRA' => [794, 25, 51, [
            'earn_wages' => 19850.0,
            'ot_amount' => 10123.5,
            'bonus' => 1653.5049999999999,
            'leave_wages' => 954.326923076923,
            'pmjjby' => 34.93589743589744,
            'pmsby' => 1.6025641025641029,
            'gross' => 32617.870384615384,
            'pf_employee' => 2382.0,
            'esic_employee' => 224.80124999999998,
            'total_deduction' => 2606.80125,
            'net_salary' => 30011.069134615384,
            'pf_employer' => 2580.5,
            'esic_employer' => 974.1387500000001,
            'ppe' => 721.1538461538462,
            'lwf' => 4.807692307692308,
            'total_contribution' => 4280.600288461538,
            'total_ctc' => 36898.470673076925,
            'service_charge' => 1203.890780435137,
            'gross_amount' => 38102.361453512065,
            'gst' => 6858.4250616321715,
            'amount_incl_gst' => 44960.78651514424,
        ]],
        'MANORANJAN MAHAPATRA' => [794, 26, 5, [
            'earn_wages' => 20644.0,
            'ot_amount' => 992.5,
            'bonus' => 1719.6452,
            'leave_wages' => 992.4999999999999,
            'pmjjby' => 36.333333333333336,
            'pmsby' => 1.666666666666667,
            'gross' => 24386.6452,
            'pf_employee' => 2477.2799999999997,
            'esic_employee' => 162.27375,
            'total_deduction' => 2639.5537499999996,
            'net_salary' => 21747.09145,
            'pf_employer' => 2683.7200000000003,
            'esic_employer' => 703.18625,
            'ppe' => 750.0,
            'lwf' => 5.0,
            'total_contribution' => 4141.90625,
            'total_ctc' => 28528.55145,
            'service_charge' => 930.8044329025424,
            'gross_amount' => 29459.355882902542,
            'gst' => 5302.684058922458,
            'amount_incl_gst' => 34762.039941825,
        ]],
        'SUNIL ROUT' => [661, 27, 7, [
            'earn_wages' => 17847.0,
            'ot_amount' => 1156.75,
            'bonus' => 1486.6551,
            'leave_wages' => 858.0288461538462,
            'pmjjby' => 37.73076923076923,
            'pmsby' => 1.730769230769231,
            'gross' => 21387.895484615387,
            'pf_employee' => 2141.64,
            'esic_employee' => 142.528125,
            'total_deduction' => 2284.1681249999997,
            'net_salary' => 19103.727359615386,
            'pf_employer' => 2320.11,
            'esic_employer' => 617.621875,
            'ppe' => 750.0,
            'lwf' => 5.1923076923076925,
            'total_contribution' => 3692.924182692308,
            'total_ctc' => 25080.819667307696,
            'service_charge' => 818.3148789757172,
            'gross_amount' => 25899.134546283414,
            'gst' => 4661.844218331014,
            'amount_incl_gst' => 30560.97876461443,
        ]],
        'CHITTARANJAN SETHI' => [661, 21, 2, [
            'earn_wages' => 13881.0,
            'ot_amount' => 330.5,
            'bonus' => 1156.2873,
            'leave_wages' => 667.3557692307692,
            'pmjjby' => 29.34615384615385,
            'pmsby' => 1.3461538461538463,
            'gross' => 16065.835376923078,
            'pf_employee' => 1665.72,
            'esic_employee' => 106.58624999999999,
            'total_deduction' => 1772.30625,
            'net_salary' => 14293.529126923078,
            'pf_employer' => 1804.53,
            'esic_employer' => 461.87375000000003,
            'ppe' => 605.7692307692308,
            'lwf' => 4.038461538461538,
            'total_contribution' => 2876.2114423076923,
            'total_ctc' => 18942.04681923077,
            'service_charge' => 618.0244089325294,
            'gross_amount' => 19560.0712281633,
            'gst' => 3520.8128210693935,
            'amount_incl_gst' => 23080.884049232693,
        ]],
        'SUBHAM KUMAR BEHERA' => [565, 24, 5, [
            'earn_wages' => 13560.0,
            'ot_amount' => 706.25,
            'bonus' => 1129.548,
            'leave_wages' => 651.9230769230769,
            'pmjjby' => 33.53846153846154,
            'pmsby' => 1.5384615384615388,
            'gross' => 16082.797999999999,
            'pf_employee' => 1627.2,
            'esic_employee' => 106.996875,
            'total_deduction' => 1734.196875,
            'net_salary' => 14348.601125,
            'pf_employer' => 1762.8,
            'esic_employer' => 463.653125,
            'ppe' => 692.3076923076924,
            'lwf' => 4.615384615384616,
            'total_contribution' => 2923.376201923077,
            'total_ctc' => 19006.174201923077,
            'service_charge' => 620.1167006559648,
            'gross_amount' => 19626.290902579043,
            'gst' => 3532.7323624642277,
            'amount_incl_gst' => 23159.02326504327,
        ]],
        'PANKAJ BHOI' => [565, 26, 0, [
            'earn_wages' => 14690.0,
            'ot_amount' => 0.0,
            'bonus' => 1223.677,
            'leave_wages' => 706.25,
            'pmjjby' => 36.333333333333336,
            'pmsby' => 1.666666666666667,
            'gross' => 16657.927,
            'pf_employee' => 1762.8,
            'esic_employee' => 110.175,
            'total_deduction' => 1872.975,
            'net_salary' => 14784.952,
            'pf_employer' => 1909.7,
            'esic_employer' => 477.425,
            'ppe' => 750.0,
            'lwf' => 5.0,
            'total_contribution' => 3142.125,
            'total_ctc' => 19800.052,
            'service_charge' => 646.0186457627119,
            'gross_amount' => 20446.070645762713,
            'gst' => 3680.292716237288,
            'amount_incl_gst' => 24126.363362,
        ]],
        'SANTOSH DAS' => [565, 25, 0, [
            'earn_wages' => 14125.0,
            'ot_amount' => 0.0,
            'bonus' => 1176.6125,
            'leave_wages' => 679.0865384615385,
            'pmjjby' => 34.93589743589744,
            'pmsby' => 1.6025641025641029,
            'gross' => 16017.2375,
            'pf_employee' => 1695.0,
            'esic_employee' => 105.9375,
            'total_deduction' => 1800.9375,
            'net_salary' => 14216.3,
            'pf_employer' => 1836.25,
            'esic_employer' => 459.0625,
            'ppe' => 721.1538461538462,
            'lwf' => 4.807692307692308,
            'total_contribution' => 3021.2740384615386,
            'total_ctc' => 19038.51153846154,
            'service_charge' => 621.1717747718384,
            'gross_amount' => 19659.683313233378,
            'gst' => 3538.7429963820077,
            'amount_incl_gst' => 23198.426309615385,
        ]],
    ];

    public function test_every_sampled_row_of_the_october_sheet_is_reproduced_with_ppe(): void
    {
        foreach (self::OCTOBER_ROWS as $name => [$rate, $days, $ot, $expected]) {
            $figures = (new ContractLabourCalculator)->calculate($rate, $days, $ot, 10, 2026);

            foreach ($expected as $key => $value) {
                $this->assertEqualsWithDelta($value, $figures[$key], 0.0001, "{$name}: {$key}");
            }
        }
    }

    public function test_ppe_is_charged_by_paid_days_and_stops_at_a_full_month(): void
    {
        $ppe = fn (float $days) => (new ContractLabourCalculator)->calculate(700, $days, 0, 10, 2026)['ppe'];

        $this->assertEqualsWithDelta(375.0, $ppe(13), 0.0001);
        $this->assertEqualsWithDelta(750.0, $ppe(26), 0.0001);
        $this->assertEqualsWithDelta(750.0, $ppe(27), 0.0001, 'a 27th paid day does not add PPE');
        $this->assertEqualsWithDelta(750.0, $ppe(31), 0.0001);
    }

    public function test_ppe_applies_to_september_too_and_can_be_switched_off_per_client(): void
    {
        $september = (new ContractLabourCalculator)->calculate(700, 26, 0, 9, 2026);
        $this->assertEqualsWithDelta(750.0, $september['ppe'], 0.0001);

        $off = (new ContractLabourCalculator)->calculate(700, 26, 0, 9, 2026, ['ppe_enabled' => false]);
        $this->assertSame(0.0, $off['ppe']);
        $this->assertEqualsWithDelta($september['total_ctc'] - 750.0, $off['total_ctc'], 0.0001);
    }
}
