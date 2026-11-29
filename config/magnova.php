<?php

// The newest release in config/releases.php gives the version shown in the sidebar and footer.
$latestRelease = (require __DIR__.'/releases.php')[0];

return [
    'epf_employee_pct' => 12.00,
    'esic_employee_pct' => 0.75,
    'bonus_pct' => 8.33,
    'bonus_cap' => 21000,
    'epf_employer_pct' => 13.00,
    'epf_admin_pct' => 0.50,
    'edli_cont_pct' => 0.50,
    'esi_employer_pct' => 3.25,
    'service_charge_pct' => 3.85,
    'cgst_pct' => 9.00,
    'sgst_pct' => 9.00,

    // Register of Wages ceilings. EPF/EDLI wage ceiling rose from 15,000 to
    // 25,000 from 17 Sep 2026; months are blended day-by-day around the change.
    'epf_wage_ceiling' => 15000,
    'epf_wage_ceiling_changes' => [
        ['from' => '2026-09-17', 'ceiling' => 25000],
    ],
    // Legacy cap used for months before register_rules_from (ESIC and bonus were computed on
    // MIN(wage, 21,000) then). It is no longer the ESIC rule from register_rules_from onwards.
    'esic_wage_ceiling' => 21000,
    // Bonus is paid only when Monthly Wage is at or below this amount (separate from ESIC).
    'bonus_eligibility_ceiling' => 21000,

    // Defaults for the ESIC rules when an establishment has saved no settings of its own.
    // Real values live in the esic_settings table (Settings > ESIC) and are effective-dated.
    'esic' => [
        'establishment_covered' => true,
        // 'statutory' follows the ESI Act; 'capped' is a non-statutory business mode.
        'calculation_mode' => 'statutory',
        'coverage_ceiling' => 21000,
        'employee_rate' => 0.75,
        'employer_rate' => 3.25,
        // Employees with an average daily wage up to this amount pay no employee share (null = off).
        'daily_wage_exemption' => 176,
        'include_bonus' => false,
        // nearest | up | down, to a whole rupee.
        'rounding' => 'exact',              // exact paise; 'nearest', 'up' and 'down' round to a whole rupee
        // Contribution periods start in these months (Apr-Sep and Oct-Mar).
        'contribution_period_start_months' => [4, 10],
    ],
    // From this month the register rounds to whole rupees and drops ESIC and
    // bonus entirely above the ceiling; earlier months keep the older logic.
    'register_rules_from' => '2026-09-01',

    // Wage-sheet rules for a contract-labour client (principal employer arrangement), copied from the client's own
    // Wages sheet (Balmer Lawrie, September 2026). Each client can override any of these in clients.payroll_parameters.
    // Shown in the sidebar and the footer; add a new entry at the top of config/releases.php with each release.
    'version' => $latestRelease['version'],
    'version_date' => substr($latestRelease['released_at'], 0, 10),
    'project_started' => '2026-09-12 07:40',   // the first commit of the project, India time
    'developer' => 'Digital Solutions Services',
    'legal_contact_email' => env('MAGNOVA_LEGAL_EMAIL') ?: 'admin@magnovahr.in',

    // The one line the contract-labour tax invoice prints under 'Particulars (Rank)'; the rank-wise split is on the annexure page.
    'contract_invoice_particulars' => 'Handling Manpower Contract',

    'contract_labour' => [
        'hours_per_day' => 8,
        'ot_multiplier' => 2,
        'bonus_pct' => 8.33,                // of earned wages, no ceiling
        'leave_factor' => 1.25,             // leave wages = rate x 1.25 / day_divisor per paid day
        'day_divisor' => 26,
        'pmjjby_per_year' => 436,
        'pmsby_per_year' => 20,
        'pf_employee_pct' => 12,            // on earned wages within the EPF ceiling of the month
        'pf_employer_pct' => 13,
        'pf_round_digits' => null,          // null = exact; 0 rounds PF to the rupee as the client's Excel sheet does
        'esic_employee_pct' => 0.75,        // on earned wages + overtime, no ceiling (as in the client's sheet)
        'esic_employer_pct' => 3.25,
        'ppe_per_month' => 750,
        'ppe_enabled' => true,              // PPE is charged every month (the September sheet had it multiplied by 0; the client wants it from September on)
        'lwf_per_month' => 5,
        'service_charge_pct' => 3.85,       // service charge = total CTC x pct / divisor
        'service_charge_divisor' => 1.18,
        'gst_pct' => 18,
    ],

    // Database backups (see App\Services\DatabaseBackup): the newest copies kept on the server, tables left out as they only hold
    // temporary data, and the disk the off-site copy goes to (the R2 bucket in config/filesystems.php, used when its bucket is set).
    'backup' => [
        'keep' => 14,
        'skip_tables' => ['sessions', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs', 'login_otps', 'password_reset_tokens'],
        'offsite_disk' => 'backup_r2',
    ],

    // HSN/SAC code for manpower supply services shown on the tax invoice.
    'hsn_sac_code' => '998525',
    'state' => 'Odisha',
    // Place named in the jurisdiction line of the contract-labour tax invoice.
    'jurisdiction' => 'Bhubaneswar',
    'company_cin' => env('MAGNOVA_COMPANY_CIN') ?: 'U74999OR2019PTC030507',
    'bank_account_type' => env('MAGNOVA_BANK_ACCOUNT_TYPE'),

    // Signature block at the foot of the AAD College and Indian Bank Zonal tax invoices.
    'invoice_signatory_name' => 'Ranjita Mohapatra',
    'invoice_signatory_title' => 'Managing Director',
    'corporate_office' => 'Plot No. 725/17, Lingipur, Bhubaneswar – 751002',
    'corporate_email' => 'magnovahr@gmail.com',

    // Shown on the tax invoice unless the establishment has saved its own text. The payment-term and
    // interest points were removed at the owner's request (17 Oct 2026).
    'default_terms_and_conditions' => "E & O.E\n"
        ."1. Subject to 'Bhubaneswar' jurisdiction only.",
];
