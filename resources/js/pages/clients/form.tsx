import { useState } from 'react';
import { Form, Head } from '@inertiajs/react';
import ClientController from '@/actions/App/Http/Controllers/ClientController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectNative } from '@/components/ui/select-native';
import { Textarea } from '@/components/ui/textarea';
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

// A titled card, so the long form reads as a few clear groups.
function Section({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: React.ReactNode;
}) {
    return (
        <section className="bg-card grid gap-4 rounded-2xl border p-5 shadow-sm">
            <div>
                <h2 className="text-sm font-semibold">{title}</h2>
                {description && (
                    <p className="text-muted-foreground mt-0.5 text-xs">
                        {description}
                    </p>
                )}
            </div>
            {children}
        </section>
    );
}

export default function ClientForm({ client }: { client?: Client }) {
    const isEdit = !!client;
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
                    className="max-w-3xl space-y-5 [&_input]:rounded-xl [&_input:not([type=checkbox]):not([type=hidden])]:h-10 [&_select]:h-10 [&_select]:rounded-xl [&_textarea]:rounded-xl"
                >
                    {({ errors, processing }) => (
                        <>
                            <Section
                                title="Establishment"
                                description="The unit or site we supply manpower to."
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Name</Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            defaultValue={client?.name}
                                            required
                                        />
                                        <InputError message={errors.name} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="unit_label">
                                            Unit / Site Label
                                        </Label>
                                        <Input
                                            id="unit_label"
                                            name="unit_label"
                                            defaultValue={
                                                client?.unit_label ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.unit_label}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="address">Address</Label>
                                    <Textarea
                                        id="address"
                                        name="address"
                                        defaultValue={client?.address ?? ''}
                                        rows={3}
                                    />
                                    <InputError message={errors.address} />
                                </div>
                            </Section>

                            <Section
                                title="Billing details"
                                description="Who is billed, and how the tax invoice looks."
                            >
                                <div className="grid gap-2">
                                    <Label htmlFor="billing_name">
                                        Billing Name{' '}
                                        <span className="text-muted-foreground font-normal">
                                            (only if a parent organization pays
                                            the bill instead of this client —
                                            leave blank otherwise)
                                        </span>
                                    </Label>
                                    <Input
                                        id="billing_name"
                                        name="billing_name"
                                        placeholder="e.g. The Head, Visakhapatnam Regional Centre of CMFRI"
                                        defaultValue={
                                            client?.billing_name ?? ''
                                        }
                                    />
                                    <InputError message={errors.billing_name} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="billing_address">
                                        Billing Address
                                    </Label>
                                    <Textarea
                                        id="billing_address"
                                        name="billing_address"
                                        defaultValue={
                                            client?.billing_address ?? ''
                                        }
                                        rows={3}
                                    />
                                    <InputError
                                        message={errors.billing_address}
                                    />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-3">
                                    <div className="grid gap-2">
                                        <Label htmlFor="gstin">GSTIN</Label>
                                        <Input
                                            id="gstin"
                                            name="gstin"
                                            defaultValue={client?.gstin ?? ''}
                                        />
                                        <InputError message={errors.gstin} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="sac_code">
                                            SAC Code
                                        </Label>
                                        <Input
                                            id="sac_code"
                                            name="sac_code"
                                            defaultValue={
                                                client?.sac_code ?? ''
                                            }
                                        />
                                        <InputError message={errors.sac_code} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="gemc_no">
                                            GEMC No.
                                        </Label>
                                        <Input
                                            id="gemc_no"
                                            name="gemc_no"
                                            placeholder="GeM contract number"
                                            defaultValue={client?.gemc_no ?? ''}
                                        />
                                        <InputError message={errors.gemc_no} />
                                    </div>
                                </div>

                                <div className="grid gap-2 sm:max-w-sm">
                                    <Label htmlFor="invoice_layout">
                                        Tax invoice design
                                    </Label>
                                    <SelectNative
                                        id="invoice_layout"
                                        name="invoice_layout"
                                        defaultValue={
                                            client?.invoice_layout ?? 'standard'
                                        }
                                    >
                                        <option value="standard">
                                            Standard design
                                        </option>
                                        <option value="aad_college">
                                            AAD College (Gopalpur) design, total
                                            rounded to the rupee
                                        </option>
                                        <option value="indian_bank_zonal">
                                            Indian Bank Zonal Office design
                                        </option>
                                        <option value="akashvani">
                                            Akashvani Cuttack design
                                        </option>
                                    </SelectNative>
                                    <p className="text-muted-foreground text-xs">
                                        Which tax invoice layout this
                                        client&apos;s invoices and PDFs use.
                                        Contract-labour clients keep their own
                                        bill. Regenerate a draft invoice after
                                        changing it.
                                    </p>
                                    <InputError
                                        message={errors.invoice_layout}
                                    />
                                </div>
                            </Section>

                            <Section
                                title="Bank details on this client's invoices"
                                description="Leave all blank to print the company's bank details from Settings. Fill in the account number to print this bank block for this client instead."
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="bank_name">
                                            Bank name
                                        </Label>
                                        <Input
                                            id="bank_name"
                                            name="bank_name"
                                            defaultValue={
                                                client?.bank_name ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.bank_name}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="bank_branch">
                                            Branch
                                        </Label>
                                        <Input
                                            id="bank_branch"
                                            name="bank_branch"
                                            defaultValue={
                                                client?.bank_branch ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.bank_branch}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="bank_account_no">
                                            Account number
                                        </Label>
                                        <Input
                                            id="bank_account_no"
                                            name="bank_account_no"
                                            defaultValue={
                                                client?.bank_account_no ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.bank_account_no}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="bank_ifsc">
                                            IFSC code
                                        </Label>
                                        <Input
                                            id="bank_ifsc"
                                            name="bank_ifsc"
                                            defaultValue={
                                                client?.bank_ifsc ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.bank_ifsc}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="bank_account_type">
                                            Account type
                                        </Label>
                                        <Input
                                            id="bank_account_type"
                                            name="bank_account_type"
                                            placeholder="CA"
                                            defaultValue={
                                                client?.bank_account_type ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.bank_account_type}
                                        />
                                    </div>
                                </div>
                            </Section>
                            <Section title="Billing period on invoices">
                                <p className="text-muted-foreground text-xs">
                                    Printed on every month&apos;s tax invoice
                                    for this client. Leave the days blank for
                                    the whole calendar month. Only the printed
                                    period changes, not attendance or wages. A
                                    period typed on one invoice still wins for
                                    that invoice.
                                </p>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="billing_from_day">
                                            From day (1-31)
                                        </Label>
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
                                        <InputError
                                            message={errors.billing_from_day}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="billing_to_day">
                                            To day (1-31)
                                        </Label>
                                        <div className="flex gap-2">
                                            <Input
                                                id="billing_to_day"
                                                name="billing_to_day"
                                                type="number"
                                                min={1}
                                                max={31}
                                                className="w-24"
                                                defaultValue={
                                                    client?.billing_to_day ?? ''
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
                                        <InputError
                                            message={errors.billing_to_day}
                                        />
                                    </div>
                                </div>
                                <p className="text-muted-foreground text-xs">
                                    Example: from 26 of the month before, to 25
                                    of the invoice month. The September invoice
                                    then prints 26-08-2026 to 25-09-2026. A day
                                    the month does not have (31 in June) becomes
                                    its last day.
                                </p>
                            </Section>

                            <Section title="Contact">
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <div className="grid gap-2">
                                        <Label htmlFor="contact_person">
                                            Contact Person
                                        </Label>
                                        <Input
                                            id="contact_person"
                                            name="contact_person"
                                            defaultValue={
                                                client?.contact_person ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.contact_person}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="contact_phone">
                                            Contact Phone
                                        </Label>
                                        <Input
                                            id="contact_phone"
                                            name="contact_phone"
                                            defaultValue={
                                                client?.contact_phone ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.contact_phone}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="contact_email">
                                            Contact Email
                                        </Label>
                                        <Input
                                            id="contact_email"
                                            type="email"
                                            name="contact_email"
                                            defaultValue={
                                                client?.contact_email ?? ''
                                            }
                                        />
                                        <InputError
                                            message={errors.contact_email}
                                        />
                                    </div>
                                </div>
                            </Section>

                            <Section title="How this client is billed">
                                <div className="grid gap-2">
                                    <Label htmlFor="payroll_profile">
                                        How is this client billed?
                                    </Label>
                                    <SelectNative
                                        id="payroll_profile"
                                        name="payroll_profile"
                                        value={profile}
                                        onChange={(e) =>
                                            setProfile(e.target.value)
                                        }
                                        className="max-w-md"
                                    >
                                        <option value="standard">
                                            Standard (regular unit)
                                        </option>
                                        <option value="contract_labour">
                                            Contract labour (principal employer)
                                        </option>
                                    </SelectNative>
                                    <p className="text-muted-foreground text-xs">
                                        A contract labour client has its own
                                        attendance register, wage sheet and tax
                                        invoice layout. Regular units are not
                                        affected.
                                    </p>
                                    <InputError
                                        message={errors.payroll_profile}
                                    />
                                </div>

                                {profile === 'contract_labour' && (
                                    <div className="grid gap-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="principal_employer_name">
                                                Principal employer
                                            </Label>
                                            <Input
                                                id="principal_employer_name"
                                                name="principal_employer_name"
                                                defaultValue={
                                                    client?.principal_employer_name ??
                                                    ''
                                                }
                                                required
                                            />
                                            <InputError
                                                message={
                                                    errors.principal_employer_name
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="principal_employer_address">
                                                Principal employer address
                                            </Label>
                                            <Textarea
                                                id="principal_employer_address"
                                                name="principal_employer_address"
                                                rows={2}
                                                defaultValue={
                                                    client?.principal_employer_address ??
                                                    ''
                                                }
                                            />
                                            <InputError
                                                message={
                                                    errors.principal_employer_address
                                                }
                                            />
                                        </div>
                                        <div className="grid gap-4 sm:grid-cols-3">
                                            <div className="grid gap-2">
                                                <Label htmlFor="principal_employer_gstin">
                                                    Principal employer GSTIN
                                                </Label>
                                                <Input
                                                    id="principal_employer_gstin"
                                                    name="principal_employer_gstin"
                                                    defaultValue={
                                                        client?.principal_employer_gstin ??
                                                        ''
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.principal_employer_gstin
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="contract_start">
                                                    Contract starts
                                                </Label>
                                                <Input
                                                    id="contract_start"
                                                    name="contract_start"
                                                    type="date"
                                                    defaultValue={
                                                        client?.contract_start ??
                                                        ''
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.contract_start
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="contract_end">
                                                    Contract ends
                                                </Label>
                                                <Input
                                                    id="contract_end"
                                                    name="contract_end"
                                                    type="date"
                                                    defaultValue={
                                                        client?.contract_end ??
                                                        ''
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.contract_end
                                                    }
                                                />
                                            </div>
                                        </div>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="buyer_order_no">
                                                    Buyer's order / PO number
                                                </Label>
                                                <Input
                                                    id="buyer_order_no"
                                                    name="buyer_order_no"
                                                    defaultValue={
                                                        client?.buyer_order_no ??
                                                        ''
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.buyer_order_no
                                                    }
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="buyer_order_date">
                                                    Order date
                                                </Label>
                                                <Input
                                                    id="buyer_order_date"
                                                    name="buyer_order_date"
                                                    type="date"
                                                    defaultValue={
                                                        client?.buyer_order_date ??
                                                        ''
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors.buyer_order_date
                                                    }
                                                />
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="register_contractor_address">
                                                Contractor address for the
                                                registers
                                            </Label>
                                            <Textarea
                                                id="register_contractor_address"
                                                name="register_contractor_address"
                                                rows={2}
                                                defaultValue={
                                                    client?.register_contractor_address ??
                                                    ''
                                                }
                                            />
                                            <p className="text-muted-foreground text-xs">
                                                Printed under &quot;Contractor
                                                name&quot; on this client&apos;s
                                                registers. It can differ from
                                                the office address in Settings.
                                            </p>
                                            <InputError
                                                message={
                                                    errors.register_contractor_address
                                                }
                                            />
                                        </div>
                                    </div>
                                )}
                            </Section>

                            <Section
                                title="Status & payroll rules"
                                description="Bonus, service charge, GST and ESIC for this unit."
                            >
                                <div className="grid gap-2">
                                    <div className="flex items-center gap-2">
                                        <Checkbox
                                            id="active"
                                            name="active"
                                            defaultChecked={
                                                client?.active ?? true
                                            }
                                        />
                                        <Label htmlFor="active">Active</Label>
                                    </div>
                                    <InputError message={errors.active} />
                                </div>

                                <div className="grid gap-2">
                                    <div className="flex items-center gap-2">
                                        <Checkbox
                                            id="bonus_enabled"
                                            name="bonus_enabled"
                                            checked={bonusOn}
                                            onCheckedChange={(value) =>
                                                setBonusOn(value === true)
                                            }
                                        />
                                        <Label htmlFor="bonus_enabled">
                                            Bonus applicable{' '}
                                            <span className="text-muted-foreground font-normal">
                                                (when ticked, every employee of
                                                this unit gets bonus in wages,
                                                payslips and invoices)
                                            </span>
                                        </Label>
                                    </div>
                                    <InputError
                                        message={errors.bonus_enabled}
                                    />
                                </div>

                                {bonusOn && (
                                    <div className="bg-muted/30 grid gap-4 rounded-xl border p-4">
                                        <input
                                            type="hidden"
                                            name="bonus_form"
                                            value="1"
                                        />
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="bonus_type">
                                                    How is the bonus worked out?
                                                </Label>
                                                <SelectNative
                                                    id="bonus_type"
                                                    name="bonus_type"
                                                    value={bonusType}
                                                    onChange={(e) =>
                                                        setBonusType(
                                                            e.target.value,
                                                        )
                                                    }
                                                >
                                                    <option value="percent">
                                                        Percentage of the
                                                        monthly wage
                                                    </option>
                                                    <option value="per_day">
                                                        Fixed rupees for each
                                                        day worked
                                                    </option>
                                                    <option value="per_month">
                                                        Fixed rupees per month
                                                    </option>
                                                </SelectNative>
                                                <InputError
                                                    message={errors.bonus_type}
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="bonus_value">
                                                    {amountLabel}
                                                </Label>
                                                <Input
                                                    id="bonus_value"
                                                    name="bonus_value"
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    placeholder={
                                                        bonusType === 'percent'
                                                            ? '8.33'
                                                            : '0'
                                                    }
                                                    defaultValue={
                                                        client?.bonus_value ??
                                                        ''
                                                    }
                                                />
                                                <InputError
                                                    message={errors.bonus_value}
                                                />
                                            </div>
                                        </div>

                                        {bonusType === 'per_month' && (
                                            <div className="flex items-center gap-2">
                                                <Checkbox
                                                    id="bonus_prorate"
                                                    name="bonus_prorate"
                                                    defaultChecked={
                                                        client?.bonus_prorate ??
                                                        false
                                                    }
                                                />
                                                <Label htmlFor="bonus_prorate">
                                                    Reduce the fixed amount for
                                                    fewer days (amount x paid
                                                    days / days in the month)
                                                </Label>
                                            </div>
                                        )}

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="bonus_limit_mode">
                                                    Monthly wage limit
                                                </Label>
                                                <SelectNative
                                                    id="bonus_limit_mode"
                                                    name="bonus_limit_mode"
                                                    value={bonusLimit}
                                                    onChange={(e) =>
                                                        setBonusLimit(
                                                            e.target.value,
                                                        )
                                                    }
                                                >
                                                    <option value="up_to">
                                                        No bonus above the limit
                                                    </option>
                                                    <option value="none">
                                                        No limit (bonus on every
                                                        wage)
                                                    </option>
                                                    <option value="different_above">
                                                        A different bonus above
                                                        the limit
                                                    </option>
                                                </SelectNative>
                                                <InputError
                                                    message={
                                                        errors.bonus_limit_mode
                                                    }
                                                />
                                            </div>
                                            {bonusLimit !== 'none' && (
                                                <div className="grid gap-2">
                                                    <Label htmlFor="bonus_ceiling">
                                                        Limit (monthly wage, Rs)
                                                    </Label>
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
                                                    <InputError
                                                        message={
                                                            errors.bonus_ceiling
                                                        }
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        {bonusLimit === 'different_above' && (
                                            <div className="grid gap-2 sm:max-w-xs">
                                                <Label htmlFor="bonus_value_above">
                                                    Bonus above the limit (
                                                    {bonusType === 'percent'
                                                        ? '%'
                                                        : 'Rs'}
                                                    )
                                                </Label>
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
                                                <InputError
                                                    message={
                                                        errors.bonus_value_above
                                                    }
                                                />
                                            </div>
                                        )}

                                        <div className="flex items-center gap-2">
                                            <Checkbox
                                                id="bonus_billed"
                                                name="bonus_billed"
                                                defaultChecked={
                                                    client?.bonus_billed ?? true
                                                }
                                            />
                                            <Label htmlFor="bonus_billed">
                                                Show the bonus on the invoice
                                                (unticked: it is paid to the
                                                employee but not billed)
                                            </Label>
                                        </div>

                                        <div className="grid gap-2 sm:max-w-sm">
                                            <Label htmlFor="bonus_in_esic">
                                                Count the bonus in ESIC wages
                                            </Label>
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
                                                    As per Settings &gt; ESIC
                                                </option>
                                                <option value="yes">Yes</option>
                                                <option value="no">No</option>
                                            </SelectNative>
                                        </div>
                                    </div>
                                )}

                                <div className="grid gap-2">
                                    <div className="flex items-center gap-2">
                                        <Checkbox
                                            id="service_charge_on_basic"
                                            name="service_charge_on_basic"
                                            defaultChecked={
                                                client?.service_charge_on_basic ??
                                                false
                                            }
                                        />
                                        <Label htmlFor="service_charge_on_basic">
                                            Service charge on Basic Wages{' '}
                                            <span className="text-muted-foreground font-normal">
                                                (ticked: service charge is
                                                worked out on Basic Wages.
                                                Unticked: on Gross Wages,
                                                including EPF, ESIC and bonus)
                                            </span>
                                        </Label>
                                    </div>
                                    <InputError
                                        message={errors.service_charge_on_basic}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <div className="flex items-center gap-2">
                                        <Checkbox
                                            id="gst_exempt"
                                            name="gst_exempt"
                                            defaultChecked={
                                                client?.gst_exempt ?? false
                                            }
                                        />
                                        <Label htmlFor="gst_exempt">
                                            No GST{' '}
                                            <span className="text-muted-foreground font-normal">
                                                (ticked: CGST and SGST are 0 in
                                                this unit's invoices and
                                                register. For educational
                                                institutions, government
                                                departments and other exempt
                                                clients)
                                            </span>
                                        </Label>
                                    </div>
                                    <InputError message={errors.gst_exempt} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="esic_unit_mode">
                                        ESIC for this unit
                                    </Label>
                                    <SelectNative
                                        id="esic_unit_mode"
                                        name="esic_unit_mode"
                                        defaultValue={
                                            client?.esic_unit_mode ??
                                            'statutory'
                                        }
                                        className="max-w-md"
                                    >
                                        <option value="statutory">
                                            Follow the ESIC rules (statutory)
                                        </option>
                                        <option value="ceiling">
                                            ESIC on the wage ceiling, even above
                                            it
                                        </option>
                                        <option value="cutoff">
                                            No ESIC when wages are above the
                                            ceiling
                                        </option>
                                    </SelectNative>
                                    <p className="text-muted-foreground text-xs">
                                        The last two are arrangements with this
                                        client, not the ESI Act rule. With the
                                        ceiling at Rs. 21,000, &quot;on the
                                        ceiling&quot; charges ESIC on Rs. 21,000
                                        for everyone in this unit, and &quot;no
                                        ESIC above the ceiling&quot; charges
                                        nothing for anyone above it, even if
                                        they were covered earlier. Other units
                                        are not affected.
                                    </p>
                                    <InputError
                                        message={errors.esic_unit_mode}
                                    />
                                </div>
                            </Section>

                            <div className="flex gap-2">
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
