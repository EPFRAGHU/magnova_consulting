import { useState } from 'react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { Form, Head } from '@inertiajs/react';
import ClientController from '@/actions/App/Http/Controllers/ClientController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectNative } from '@/components/ui/select-native';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index } from '@/routes/clients';

type Client = {
    id: number;
    name: string;
    unit_label: string | null;
    address: string | null;
    gstin: string | null;
    sac_code: string | null;
    gemc_no: string | null;
    billing_name: string | null;
    billing_address: string | null;
    contact_person: string | null;
    contact_phone: string | null;
    contact_email: string | null;
    active: boolean;
    bonus_enabled: boolean;
    bonus_type: string;
    bonus_value: string | null;
    bonus_prorate: boolean;
    bonus_limit_mode: string;
    bonus_ceiling: string | null;
    bonus_value_above: string | null;
    bonus_billed: boolean;
    bonus_in_esic: boolean | null;
    service_charge_on_basic: boolean;
    gst_exempt: boolean;
    esic_unit_mode: string;
    payroll_profile: string;
    principal_employer_name: string | null;
    principal_employer_address: string | null;
    principal_employer_gstin: string | null;
    contract_start: string | null;
    contract_end: string | null;
    register_contractor_address: string | null;
    buyer_order_no: string | null;
    buyer_order_date: string | null;
    billing_from_day: number | null;
    billing_from_month: string;
    billing_to_day: number | null;
    billing_to_month: string;
    invoice_layout: string;
    bank_name: string | null;
    bank_branch: string | null;
    bank_account_no: string | null;
    bank_ifsc: string | null;
    bank_account_type: string | null;
};

// Every field sits in exactly one tab. All tabs stay mounted (the inactive ones are only hidden), so one
// Save sends every field, and a server error in a hidden tab can still be marked on its tab.
const TABS = [
    {
        key: 'establishment',
        label: 'Establishment',
        fields: [
            'name',
            'unit_label',
            'address',
            'active',
            'contact_person',
            'contact_phone',
            'contact_email',
        ],
    },
    {
        key: 'billing',
        label: 'Billing',
        fields: [
            'billing_name',
            'billing_address',
            'gemc_no',
            'billing_from_day',
            'billing_from_month',
            'billing_to_day',
            'billing_to_month',
        ],
    },
    {
        key: 'gst',
        label: 'GST & charges',
        fields: ['gstin', 'sac_code', 'gst_exempt', 'service_charge_on_basic'],
    },
    { key: 'design', label: 'Invoice design', fields: ['invoice_layout'] },
    {
        key: 'bank',
        label: 'Bank details',
        fields: [
            'bank_name',
            'bank_branch',
            'bank_account_no',
            'bank_ifsc',
            'bank_account_type',
        ],
    },
    {
        key: 'model',
        label: 'Billing model',
        fields: [
            'payroll_profile',
            'principal_employer_name',
            'principal_employer_address',
            'principal_employer_gstin',
            'contract_start',
            'contract_end',
            'buyer_order_no',
            'buyer_order_date',
            'register_contractor_address',
        ],
    },
    {
        key: 'bonus',
        label: 'Bonus & ESIC',
        fields: [
            'bonus_enabled',
            'bonus_type',
            'bonus_value',
            'bonus_prorate',
            'bonus_limit_mode',
            'bonus_ceiling',
            'bonus_value_above',
            'bonus_billed',
            'bonus_in_esic',
            'esic_unit_mode',
        ],
    },
] as const;

type TabKey = (typeof TABS)[number]['key'];

// One tab's content. Inactive tabs are hidden, never unmounted.
function Panel({
    id,
    active,
    children,
}: {
    id: TabKey;
    active: boolean;
    children: ReactNode;
}) {
    return (
        <div
            role="tabpanel"
            id={`panel-${id}`}
            aria-labelledby={`tab-${id}`}
            data-panel={id}
            hidden={!active}
            className={cn(active ? 'grid gap-8' : 'hidden')}
        >
            {children}
        </div>
    );
}

// A titled group inside a tab.
function Block({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <section className="grid gap-4 border-t pt-6 first:border-t-0 first:pt-0">
            <div>
                <h2 className="text-sm font-semibold">{title}</h2>
                {description && (
                    <p className="text-muted-foreground mt-0.5 max-w-3xl text-xs">
                        {description}
                    </p>
                )}
            </div>
            {children}
        </section>
    );
}

function Field({
    id,
    label,
    hint,
    error,
    className,
    children,
}: {
    id: string;
    label: ReactNode;
    hint?: ReactNode;
    error?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('grid content-start gap-1.5', className)}>
            <Label htmlFor={id}>{label}</Label>
            {children}
            {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
            <InputError message={error} />
        </div>
    );
}

// A tick box with its explanation under it, as one bordered row.
function CheckField({
    id,
    label,
    hint,
    error,
    ...checkbox
}: {
    id: string;
    label: ReactNode;
    hint?: ReactNode;
    error?: string;
} & ComponentProps<typeof Checkbox>) {
    return (
        <div className="grid gap-1">
            <div className="flex items-start gap-3 rounded-lg border p-3.5">
                <Checkbox id={id} className="mt-0.5" {...checkbox} />
                <div className="grid gap-0.5">
                    <Label htmlFor={id}>{label}</Label>
                    {hint && (
                        <p className="text-muted-foreground text-xs">{hint}</p>
                    )}
                </div>
            </div>
            <InputError message={error} />
        </div>
    );
}

export default function ClientForm({ client }: { client?: Client }) {
    const isEdit = !!client;
    const [tab, setTab] = useState<TabKey>('establishment');
    const [profile, setProfile] = useState(
        client?.payroll_profile ?? 'standard',
    );
    const [bonusOn, setBonusOn] = useState(client?.bonus_enabled ?? false);
    const [bonusType, setBonusType] = useState(client?.bonus_type ?? 'percent');
    const [bonusLimit, setBonusLimit] = useState(
        client?.bonus_limit_mode ?? 'up_to',
    );
    const amountLabel =
        bonusType === 'percent' ? 'Bonus percentage (%)' : 'Bonus amount (Rs)';
    const submitOptions = isEdit
        ? ClientController.update.form(client!.id)
        : ClientController.store.form();

    const tabOfField = (field: string) =>
        TABS.find((t) => (t.fields as readonly string[]).includes(field))?.key;

    // Left/Right (and Home/End) move between the tabs, as on any tab bar.
    const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
        const at = TABS.findIndex((t) => t.key === tab);
        const to =
            e.key === 'ArrowRight'
                ? (at + 1) % TABS.length
                : e.key === 'ArrowLeft'
                  ? (at - 1 + TABS.length) % TABS.length
                  : e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? TABS.length - 1
                      : -1;
        if (to < 0) {
            return;
        }
        e.preventDefault();
        setTab(TABS[to].key);
        document.getElementById(`tab-${TABS[to].key}`)?.focus();
    };

    return (
        <>
            <Head title={isEdit ? 'Edit Client' : 'Add Client'} />
            <div className="flex h-full flex-1 flex-col gap-4 p-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight">
                        {isEdit ? 'Edit Client' : 'Add Client'}
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Establishment details used on invoices and payslips
                    </p>
                </div>

                <Form
                    {...submitOptions}
                    // A required field inside a hidden tab cannot show its message, so open that tab first.
                    onInvalidCapture={(e) => {
                        const field = e.target as HTMLInputElement;
                        const key = field
                            .closest('[data-panel]')
                            ?.getAttribute('data-panel') as TabKey | null;
                        if (key && key !== tab) {
                            setTab(key);
                            requestAnimationFrame(() => field.reportValidity());
                        }
                    }}
                    // After a server-side error, show the first tab that has one.
                    onError={(errs) => {
                        const first = Object.keys(errs)
                            .map(tabOfField)
                            .find(Boolean);
                        if (first) {
                            setTab(first);
                        }
                    }}
                    className="max-w-5xl [&_input]:rounded-xl [&_input:not([type=checkbox]):not([type=hidden])]:h-10 [&_select]:h-10 [&_select]:rounded-xl [&_textarea]:rounded-xl"
                >
                    {({ errors, processing }) => (
                        <>
                            <div
                                role="tablist"
                                aria-label="Client details"
                                onKeyDown={onTabKey}
                                className="flex gap-1 overflow-x-auto overflow-y-hidden border-b"
                            >
                                {TABS.map((t) => {
                                    const selected = tab === t.key;
                                    const hasError = t.fields.some(
                                        (f) =>
                                            (errors as Record<string, string>)[
                                                f
                                            ],
                                    );

                                    return (
                                        <button
                                            key={t.key}
                                            type="button"
                                            role="tab"
                                            id={`tab-${t.key}`}
                                            aria-selected={selected}
                                            aria-controls={`panel-${t.key}`}
                                            tabIndex={selected ? 0 : -1}
                                            onClick={() => setTab(t.key)}
                                            className={cn(
                                                'flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                                                selected
                                                    ? 'border-primary text-foreground'
                                                    : 'text-muted-foreground hover:text-foreground border-transparent',
                                            )}
                                        >
                                            {t.label}
                                            {hasError && (
                                                <span
                                                    className="bg-destructive size-1.5 rounded-full"
                                                    title="This tab has a problem"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="bg-card rounded-b-2xl border border-t-0 p-6 shadow-sm">
                                <Panel
                                    id="establishment"
                                    active={tab === 'establishment'}
                                >
                                    <Block
                                        title="Establishment"
                                        description="The unit or site we supply manpower to."
                                    >
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Field
                                                id="name"
                                                label="Name"
                                                error={errors.name}
                                            >
                                                <Input
                                                    id="name"
                                                    name="name"
                                                    defaultValue={client?.name}
                                                    required
                                                />
                                            </Field>
                                            <Field
                                                id="unit_label"
                                                label="Unit / Site Label"
                                                error={errors.unit_label}
                                            >
                                                <Input
                                                    id="unit_label"
                                                    name="unit_label"
                                                    defaultValue={
                                                        client?.unit_label ?? ''
                                                    }
                                                />
                                            </Field>
                                        </div>
                                        <Field
                                            id="address"
                                            label="Address"
                                            error={errors.address}
                                        >
                                            <Textarea
                                                id="address"
                                                name="address"
                                                defaultValue={
                                                    client?.address ?? ''
                                                }
                                                rows={3}
                                            />
                                        </Field>
                                        <CheckField
                                            id="active"
                                            name="active"
                                            label="Active"
                                            hint="Untick to stop using this client without deleting it."
                                            error={errors.active}
                                            defaultChecked={
                                                client?.active ?? true
                                            }
                                        />
                                    </Block>

                                    <Block title="Contact">
                                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                            <Field
                                                id="contact_person"
                                                label="Contact Person"
                                                error={errors.contact_person}
                                            >
                                                <Input
                                                    id="contact_person"
                                                    name="contact_person"
                                                    defaultValue={
                                                        client?.contact_person ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="contact_phone"
                                                label="Contact Phone"
                                                error={errors.contact_phone}
                                            >
                                                <Input
                                                    id="contact_phone"
                                                    name="contact_phone"
                                                    defaultValue={
                                                        client?.contact_phone ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="contact_email"
                                                label="Contact Email"
                                                error={errors.contact_email}
                                            >
                                                <Input
                                                    id="contact_email"
                                                    type="email"
                                                    name="contact_email"
                                                    defaultValue={
                                                        client?.contact_email ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                        </div>
                                    </Block>
                                </Panel>

                                <Panel id="billing" active={tab === 'billing'}>
                                    <Block
                                        title="Who is billed"
                                        description="Leave the billing name blank unless a parent organization pays the bill instead of this client."
                                    >
                                        <Field
                                            id="billing_name"
                                            label="Billing Name"
                                            error={errors.billing_name}
                                        >
                                            <Input
                                                id="billing_name"
                                                name="billing_name"
                                                placeholder="e.g. The Head, Visakhapatnam Regional Centre of CMFRI"
                                                defaultValue={
                                                    client?.billing_name ?? ''
                                                }
                                            />
                                        </Field>
                                        <Field
                                            id="billing_address"
                                            label="Billing Address"
                                            error={errors.billing_address}
                                        >
                                            <Textarea
                                                id="billing_address"
                                                name="billing_address"
                                                defaultValue={
                                                    client?.billing_address ??
                                                    ''
                                                }
                                                rows={3}
                                            />
                                        </Field>
                                        <Field
                                            id="gemc_no"
                                            label="GEMC No."
                                            error={errors.gemc_no}
                                            className="sm:max-w-sm"
                                        >
                                            <Input
                                                id="gemc_no"
                                                name="gemc_no"
                                                placeholder="GeM contract number"
                                                defaultValue={
                                                    client?.gemc_no ?? ''
                                                }
                                            />
                                        </Field>
                                    </Block>

                                    <Block
                                        title="Billing period on invoices"
                                        description="Printed on every month's tax invoice for this client. Leave the days blank for the whole calendar month. Only the printed period changes, not attendance or wages. A period typed on one invoice still wins for that invoice."
                                    >
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Field
                                                id="billing_from_day"
                                                label="From day (1-31)"
                                                error={errors.billing_from_day}
                                            >
                                                <div className="flex gap-2">
                                                    <Input
                                                        id="billing_from_day"
                                                        name="billing_from_day"
                                                        type="number"
                                                        min={1}
                                                        max={31}
                                                        className="w-24"
                                                        defaultValue={
                                                            client?.billing_from_day ??
                                                            ''
                                                        }
                                                    />
                                                    <SelectNative
                                                        name="billing_from_month"
                                                        defaultValue={
                                                            client?.billing_from_month ??
                                                            'same'
                                                        }
                                                    >
                                                        <option value="same">
                                                            of the invoice month
                                                        </option>
                                                        <option value="previous">
                                                            of the month before
                                                        </option>
                                                    </SelectNative>
                                                </div>
                                            </Field>
                                            <Field
                                                id="billing_to_day"
                                                label="To day (1-31)"
                                                error={errors.billing_to_day}
                                            >
                                                <div className="flex gap-2">
                                                    <Input
                                                        id="billing_to_day"
                                                        name="billing_to_day"
                                                        type="number"
                                                        min={1}
                                                        max={31}
                                                        className="w-24"
                                                        defaultValue={
                                                            client?.billing_to_day ??
                                                            ''
                                                        }
                                                    />
                                                    <SelectNative
                                                        name="billing_to_month"
                                                        defaultValue={
                                                            client?.billing_to_month ??
                                                            'same'
                                                        }
                                                    >
                                                        <option value="same">
                                                            of the invoice month
                                                        </option>
                                                        <option value="next">
                                                            of the month after
                                                        </option>
                                                    </SelectNative>
                                                </div>
                                            </Field>
                                        </div>
                                        <p className="text-muted-foreground text-xs">
                                            Example: from 26 of the month
                                            before, to 25 of the invoice month.
                                            The September invoice then prints
                                            26-08-2026 to 25-09-2026. A day the
                                            month does not have (31 in June)
                                            becomes its last day.
                                        </p>
                                    </Block>
                                </Panel>

                                <Panel id="gst" active={tab === 'gst'}>
                                    <Block
                                        title="Tax registration"
                                        description="Printed in the Details of Receiver on the tax invoice."
                                    >
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Field
                                                id="gstin"
                                                label="GSTIN"
                                                error={errors.gstin}
                                            >
                                                <Input
                                                    id="gstin"
                                                    name="gstin"
                                                    defaultValue={
                                                        client?.gstin ?? ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="sac_code"
                                                label="SAC Code"
                                                error={errors.sac_code}
                                            >
                                                <Input
                                                    id="sac_code"
                                                    name="sac_code"
                                                    defaultValue={
                                                        client?.sac_code ?? ''
                                                    }
                                                />
                                            </Field>
                                        </div>
                                    </Block>

                                    <Block
                                        title="GST and service charge"
                                        description="How this client's invoices are worked out."
                                    >
                                        <CheckField
                                            id="service_charge_on_basic"
                                            name="service_charge_on_basic"
                                            label="Service charge on Basic Wages"
                                            hint="Ticked: service charge is worked out on Basic Wages. Unticked: on Gross Wages, including EPF, ESIC and bonus."
                                            error={
                                                errors.service_charge_on_basic
                                            }
                                            defaultChecked={
                                                client?.service_charge_on_basic ??
                                                false
                                            }
                                        />
                                        <CheckField
                                            id="gst_exempt"
                                            name="gst_exempt"
                                            label="No GST"
                                            hint="Ticked: CGST and SGST are 0 in this unit's invoices and register. For educational institutions, government departments and other exempt clients."
                                            error={errors.gst_exempt}
                                            defaultChecked={
                                                client?.gst_exempt ?? false
                                            }
                                        />
                                    </Block>
                                </Panel>

                                <Panel id="design" active={tab === 'design'}>
                                    <Block
                                        title="Tax invoice design"
                                        description="Which tax invoice layout this client's invoices and PDFs use. Contract-labour clients keep their own bill. Regenerate a draft invoice after changing it."
                                    >
                                        <Field
                                            id="invoice_layout"
                                            label="Design"
                                            error={errors.invoice_layout}
                                            className="sm:max-w-lg"
                                        >
                                            <SelectNative
                                                id="invoice_layout"
                                                name="invoice_layout"
                                                defaultValue={
                                                    client?.invoice_layout ??
                                                    'standard'
                                                }
                                            >
                                                <option value="standard">
                                                    Standard design
                                                </option>
                                                <option value="aad_college">
                                                    AAD College (Gopalpur)
                                                    design, total rounded to the
                                                    rupee
                                                </option>
                                                <option value="indian_bank_zonal">
                                                    Indian Bank Zonal Office
                                                    design
                                                </option>
                                                <option value="akashvani">
                                                    Akashvani Cuttack design
                                                </option>
                                            </SelectNative>
                                        </Field>
                                    </Block>
                                </Panel>

                                <Panel id="bank" active={tab === 'bank'}>
                                    <Block
                                        title="Bank details on this client's invoices"
                                        description="Leave all blank to print the company's bank details from Settings. Fill in the account number to print this bank block for this client instead."
                                    >
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Field
                                                id="bank_name"
                                                label="Bank name"
                                                error={errors.bank_name}
                                            >
                                                <Input
                                                    id="bank_name"
                                                    name="bank_name"
                                                    defaultValue={
                                                        client?.bank_name ?? ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="bank_branch"
                                                label="Branch"
                                                error={errors.bank_branch}
                                            >
                                                <Input
                                                    id="bank_branch"
                                                    name="bank_branch"
                                                    defaultValue={
                                                        client?.bank_branch ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="bank_account_no"
                                                label="Account number"
                                                error={errors.bank_account_no}
                                            >
                                                <Input
                                                    id="bank_account_no"
                                                    name="bank_account_no"
                                                    defaultValue={
                                                        client?.bank_account_no ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="bank_ifsc"
                                                label="IFSC code"
                                                error={errors.bank_ifsc}
                                            >
                                                <Input
                                                    id="bank_ifsc"
                                                    name="bank_ifsc"
                                                    defaultValue={
                                                        client?.bank_ifsc ?? ''
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                id="bank_account_type"
                                                label="Account type"
                                                error={errors.bank_account_type}
                                            >
                                                <Input
                                                    id="bank_account_type"
                                                    name="bank_account_type"
                                                    placeholder="CA"
                                                    defaultValue={
                                                        client?.bank_account_type ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                        </div>
                                    </Block>
                                </Panel>

                                <Panel id="model" active={tab === 'model'}>
                                    <Block title="How this client is billed">
                                        <Field
                                            id="payroll_profile"
                                            label="How is this client billed?"
                                            hint="A contract labour client has its own attendance register, wage sheet and tax invoice layout. Regular units are not affected."
                                            error={errors.payroll_profile}
                                            className="sm:max-w-md"
                                        >
                                            <SelectNative
                                                id="payroll_profile"
                                                name="payroll_profile"
                                                value={profile}
                                                onChange={(e) =>
                                                    setProfile(e.target.value)
                                                }
                                            >
                                                <option value="standard">
                                                    Standard (regular unit)
                                                </option>
                                                <option value="contract_labour">
                                                    Contract labour (principal
                                                    employer)
                                                </option>
                                            </SelectNative>
                                        </Field>
                                    </Block>

                                    {profile === 'contract_labour' && (
                                        <Block title="Contract labour details">
                                            <Field
                                                id="principal_employer_name"
                                                label="Principal employer"
                                                error={
                                                    errors.principal_employer_name
                                                }
                                            >
                                                <Input
                                                    id="principal_employer_name"
                                                    name="principal_employer_name"
                                                    defaultValue={
                                                        client?.principal_employer_name ??
                                                        ''
                                                    }
                                                    required
                                                />
                                            </Field>
                                            <Field
                                                id="principal_employer_address"
                                                label="Principal employer address"
                                                error={
                                                    errors.principal_employer_address
                                                }
                                            >
                                                <Textarea
                                                    id="principal_employer_address"
                                                    name="principal_employer_address"
                                                    rows={2}
                                                    defaultValue={
                                                        client?.principal_employer_address ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                                <Field
                                                    id="principal_employer_gstin"
                                                    label="Principal employer GSTIN"
                                                    error={
                                                        errors.principal_employer_gstin
                                                    }
                                                >
                                                    <Input
                                                        id="principal_employer_gstin"
                                                        name="principal_employer_gstin"
                                                        defaultValue={
                                                            client?.principal_employer_gstin ??
                                                            ''
                                                        }
                                                    />
                                                </Field>
                                                <Field
                                                    id="contract_start"
                                                    label="Contract starts"
                                                    error={
                                                        errors.contract_start
                                                    }
                                                >
                                                    <Input
                                                        id="contract_start"
                                                        name="contract_start"
                                                        type="date"
                                                        defaultValue={
                                                            client?.contract_start ??
                                                            ''
                                                        }
                                                    />
                                                </Field>
                                                <Field
                                                    id="contract_end"
                                                    label="Contract ends"
                                                    error={errors.contract_end}
                                                >
                                                    <Input
                                                        id="contract_end"
                                                        name="contract_end"
                                                        type="date"
                                                        defaultValue={
                                                            client?.contract_end ??
                                                            ''
                                                        }
                                                    />
                                                </Field>
                                            </div>
                                            <div className="grid gap-4 sm:grid-cols-2">
                                                <Field
                                                    id="buyer_order_no"
                                                    label="Buyer's order / PO number"
                                                    error={
                                                        errors.buyer_order_no
                                                    }
                                                >
                                                    <Input
                                                        id="buyer_order_no"
                                                        name="buyer_order_no"
                                                        defaultValue={
                                                            client?.buyer_order_no ??
                                                            ''
                                                        }
                                                    />
                                                </Field>
                                                <Field
                                                    id="buyer_order_date"
                                                    label="Order date"
                                                    error={
                                                        errors.buyer_order_date
                                                    }
                                                >
                                                    <Input
                                                        id="buyer_order_date"
                                                        name="buyer_order_date"
                                                        type="date"
                                                        defaultValue={
                                                            client?.buyer_order_date ??
                                                            ''
                                                        }
                                                    />
                                                </Field>
                                            </div>
                                            <Field
                                                id="register_contractor_address"
                                                label="Contractor address for the registers"
                                                hint={
                                                    <>
                                                        Printed under
                                                        &quot;Contractor
                                                        name&quot; on this
                                                        client&apos;s registers.
                                                        It can differ from the
                                                        office address in
                                                        Settings.
                                                    </>
                                                }
                                                error={
                                                    errors.register_contractor_address
                                                }
                                            >
                                                <Textarea
                                                    id="register_contractor_address"
                                                    name="register_contractor_address"
                                                    rows={2}
                                                    defaultValue={
                                                        client?.register_contractor_address ??
                                                        ''
                                                    }
                                                />
                                            </Field>
                                        </Block>
                                    )}
                                </Panel>

                                <Panel id="bonus" active={tab === 'bonus'}>
                                    <Block
                                        title="Bonus"
                                        description="Bonus for every employee of this unit."
                                    >
                                        <CheckField
                                            id="bonus_enabled"
                                            name="bonus_enabled"
                                            label="Bonus applicable"
                                            hint="When ticked, every employee of this unit gets bonus in wages, payslips and invoices."
                                            error={errors.bonus_enabled}
                                            checked={bonusOn}
                                            onCheckedChange={(value) =>
                                                setBonusOn(value === true)
                                            }
                                        />

                                        {bonusOn && (
                                            <div className="bg-muted/30 grid gap-4 rounded-xl border p-4">
                                                <input
                                                    type="hidden"
                                                    name="bonus_form"
                                                    value="1"
                                                />
                                                <div className="grid gap-4 sm:grid-cols-2">
                                                    <Field
                                                        id="bonus_type"
                                                        label="How is the bonus worked out?"
                                                        error={
                                                            errors.bonus_type
                                                        }
                                                    >
                                                        <SelectNative
                                                            id="bonus_type"
                                                            name="bonus_type"
                                                            value={bonusType}
                                                            onChange={(e) =>
                                                                setBonusType(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                        >
                                                            <option value="percent">
                                                                Percentage of
                                                                the monthly wage
                                                            </option>
                                                            <option value="per_day">
                                                                Fixed rupees for
                                                                each day worked
                                                            </option>
                                                            <option value="per_month">
                                                                Fixed rupees per
                                                                month
                                                            </option>
                                                        </SelectNative>
                                                    </Field>
                                                    <Field
                                                        id="bonus_value"
                                                        label={amountLabel}
                                                        error={
                                                            errors.bonus_value
                                                        }
                                                    >
                                                        <Input
                                                            id="bonus_value"
                                                            name="bonus_value"
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            placeholder={
                                                                bonusType ===
                                                                'percent'
                                                                    ? '8.33'
                                                                    : '0'
                                                            }
                                                            defaultValue={
                                                                client?.bonus_value ??
                                                                ''
                                                            }
                                                        />
                                                    </Field>
                                                </div>

                                                {bonusType === 'per_month' && (
                                                    <CheckField
                                                        id="bonus_prorate"
                                                        name="bonus_prorate"
                                                        label="Reduce the fixed amount for fewer days"
                                                        hint="Amount x paid days / days in the month."
                                                        defaultChecked={
                                                            client?.bonus_prorate ??
                                                            false
                                                        }
                                                    />
                                                )}

                                                <div className="grid gap-4 sm:grid-cols-2">
                                                    <Field
                                                        id="bonus_limit_mode"
                                                        label="Monthly wage limit"
                                                        error={
                                                            errors.bonus_limit_mode
                                                        }
                                                    >
                                                        <SelectNative
                                                            id="bonus_limit_mode"
                                                            name="bonus_limit_mode"
                                                            value={bonusLimit}
                                                            onChange={(e) =>
                                                                setBonusLimit(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                        >
                                                            <option value="up_to">
                                                                No bonus above
                                                                the limit
                                                            </option>
                                                            <option value="none">
                                                                No limit (bonus
                                                                on every wage)
                                                            </option>
                                                            <option value="different_above">
                                                                A different
                                                                bonus above the
                                                                limit
                                                            </option>
                                                        </SelectNative>
                                                    </Field>
                                                    {bonusLimit !== 'none' && (
                                                        <Field
                                                            id="bonus_ceiling"
                                                            label="Limit (monthly wage, Rs)"
                                                            error={
                                                                errors.bonus_ceiling
                                                            }
                                                        >
                                                            <Input
                                                                id="bonus_ceiling"
                                                                name="bonus_ceiling"
                                                                type="number"
                                                                step="0.01"
                                                                min="0"
                                                                placeholder="21000"
                                                                defaultValue={
                                                                    client?.bonus_ceiling ??
                                                                    ''
                                                                }
                                                            />
                                                        </Field>
                                                    )}
                                                </div>

                                                {bonusLimit ===
                                                    'different_above' && (
                                                    <Field
                                                        id="bonus_value_above"
                                                        label={`Bonus above the limit (${bonusType === 'percent' ? '%' : 'Rs'})`}
                                                        error={
                                                            errors.bonus_value_above
                                                        }
                                                        className="sm:max-w-xs"
                                                    >
                                                        <Input
                                                            id="bonus_value_above"
                                                            name="bonus_value_above"
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            defaultValue={
                                                                client?.bonus_value_above ??
                                                                ''
                                                            }
                                                        />
                                                    </Field>
                                                )}

                                                <CheckField
                                                    id="bonus_billed"
                                                    name="bonus_billed"
                                                    label="Show the bonus on the invoice"
                                                    hint="Unticked: it is paid to the employee but not billed."
                                                    defaultChecked={
                                                        client?.bonus_billed ??
                                                        true
                                                    }
                                                />

                                                <Field
                                                    id="bonus_in_esic"
                                                    label="Count the bonus in ESIC wages"
                                                    className="sm:max-w-sm"
                                                >
                                                    <SelectNative
                                                        id="bonus_in_esic"
                                                        name="bonus_in_esic"
                                                        defaultValue={
                                                            client?.bonus_in_esic ===
                                                                null ||
                                                            client?.bonus_in_esic ===
                                                                undefined
                                                                ? 'follow'
                                                                : client.bonus_in_esic
                                                                  ? 'yes'
                                                                  : 'no'
                                                        }
                                                    >
                                                        <option value="follow">
                                                            As per Settings &gt;
                                                            ESIC
                                                        </option>
                                                        <option value="yes">
                                                            Yes
                                                        </option>
                                                        <option value="no">
                                                            No
                                                        </option>
                                                    </SelectNative>
                                                </Field>
                                            </div>
                                        )}
                                    </Block>

                                    <Block title="ESIC">
                                        <Field
                                            id="esic_unit_mode"
                                            label="ESIC for this unit"
                                            hint='The last two are arrangements with this client, not the ESI Act rule. With the ceiling at Rs. 21,000, "on the ceiling" charges ESIC on Rs. 21,000 for everyone in this unit, and "no ESIC above the ceiling" charges nothing for anyone above it, even if they were covered earlier. Other units are not affected.'
                                            error={errors.esic_unit_mode}
                                            className="sm:max-w-md"
                                        >
                                            <SelectNative
                                                id="esic_unit_mode"
                                                name="esic_unit_mode"
                                                defaultValue={
                                                    client?.esic_unit_mode ??
                                                    'statutory'
                                                }
                                            >
                                                <option value="statutory">
                                                    Follow the ESIC rules
                                                    (statutory)
                                                </option>
                                                <option value="ceiling">
                                                    ESIC on the wage ceiling,
                                                    even above it
                                                </option>
                                                <option value="cutoff">
                                                    No ESIC when wages are above
                                                    the ceiling
                                                </option>
                                            </SelectNative>
                                        </Field>
                                    </Block>
                                </Panel>
                            </div>

                            <div className="bg-background/95 sticky bottom-0 z-10 -mx-4 mt-4 flex gap-2 border-t px-4 py-3 backdrop-blur">
                                <Button type="submit" disabled={processing}>
                                    {isEdit ? 'Save Changes' : 'Create Client'}
                                </Button>
                                <Button asChild variant="outline">
                                    <a href={index().url}>Cancel</a>
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>
        </>
    );
}

ClientForm.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Clients', href: index() },
        { title: 'Client Form', href: index() },
    ],
};
