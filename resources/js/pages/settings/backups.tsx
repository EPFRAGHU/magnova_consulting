import { Head, router } from '@inertiajs/react';
import { Check, Download, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { download, index, store } from '@/routes/backups';

type Backup = {
    file: string;
    created_at: string;
    size: number;
    tables: Record<string, number>;
    verified: boolean;
    offsite: boolean | null;
    offsite_error: string | null;
};

const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
];

// 2026-11-04 02:30:05 -> 04 Nov 2026, 02:30 AM (India time, read from the text).
function formatWhen(value: string): string {
    const [date, time = '00:00:00'] = value.split(' ');
    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const hour12 = hours % 12 === 0 ? 12 : hours % 12;

    return `${String(day).padStart(2, '0')} ${MONTHS[month - 1]} ${year}, ${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

const kb = (bytes: number) =>
    bytes >= 1048576
        ? `${(bytes / 1048576).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function Backups({
    backups,
    offsite_configured,
    keep,
}: {
    backups: Backup[];
    offsite_configured: boolean;
    keep: number;
}) {
    const [working, setWorking] = useState(false);

    const backUpNow = () => {
        setWorking(true);
        router.post(
            store().url,
            {},
            { preserveScroll: true, onFinish: () => setWorking(false) },
        );
    };

    return (
        <>
            <Head title="Backups" />
            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Database backups"
                    description="A full, checked copy of all your data, made automatically every night at 2:30 AM India time. Press the button to make one right now."
                />

                <div className="bg-card flex flex-wrap items-center gap-4 rounded-2xl border p-4 shadow-sm">
                    <Button onClick={backUpNow} disabled={working}>
                        <ShieldCheck />
                        {working ? 'Backing up...' : 'Back up now'}
                    </Button>
                    <p className="text-muted-foreground text-xs">
                        The newest {keep} copies stay on the server.{' '}
                        {offsite_configured
                            ? 'Each backup is also copied to your private R2 bucket.'
                            : 'The off-site R2 copy is not set up yet, so download copies you want to keep elsewhere.'}
                    </p>
                </div>

                <div className="bg-card overflow-hidden rounded-2xl border shadow-sm">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-muted/50 text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                            <tr className="border-b">
                                <th className="px-5 py-3.5">Made on</th>
                                <th className="px-3 py-3.5">Size</th>
                                <th className="px-3 py-3.5">Rows</th>
                                <th className="px-3 py-3.5">Checked</th>
                                <th className="px-3 py-3.5">R2 copy</th>
                                <th className="px-5 py-3.5 text-right" />
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {backups.map((backup) => (
                                <tr
                                    key={backup.file}
                                    className="hover:bg-muted/40 transition-colors"
                                >
                                    <td className="px-5 py-3.5">
                                        {formatWhen(backup.created_at)}
                                    </td>
                                    <td className="px-3 py-3.5">
                                        {kb(backup.size)}
                                    </td>
                                    <td
                                        className="px-3 py-3.5"
                                        title={Object.entries(backup.tables)
                                            .map(([t, n]) => `${t}: ${n}`)
                                            .join('\n')}
                                    >
                                        {Object.values(backup.tables)
                                            .reduce((a, b) => a + b, 0)
                                            .toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-3.5">
                                        {backup.verified ? (
                                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                                <Check className="size-4" /> Yes
                                            </span>
                                        ) : (
                                            <span className="text-destructive inline-flex items-center gap-1">
                                                <X className="size-4" /> Failed
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-3 py-3.5">
                                        {backup.offsite ? (
                                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                                <Check className="size-4" />{' '}
                                                Uploaded
                                            </span>
                                        ) : backup.offsite_error ? (
                                            <span
                                                className="text-destructive"
                                                title={backup.offsite_error}
                                            >
                                                Failed
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground">
                                                Not set up
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <Button
                                            asChild
                                            variant="ghost"
                                            size="sm"
                                        >
                                            <a href={download(backup.file).url}>
                                                <Download /> Download
                                            </a>
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {backups.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="text-muted-foreground px-5 py-10 text-center"
                                    >
                                        No backup yet. Press Back up now to make
                                        the first one.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
}

Backups.layout = {
    breadcrumbs: [
        {
            title: 'Backups',
            href: index(),
        },
    ],
};
