import { Head } from '@inertiajs/react';

import ClinicLayout from '../../layouts/ClinicLayout';
import {
    Breadcrumbs,
    SectionHeading,
    ServiceCard,
    type ServiceView,
    priceLabel,
    durationLabel,
} from '../../components/storefront';

interface Props {
    services: ServiceView[];
}

export default function ServicesIndex({ services }: Props) {
    return (
        <ClinicLayout>
            <Head title="Dental Services & Transparent Pricing" />

            <div className="mx-auto max-w-6xl px-4 py-10">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Services' }]} />

                <div className="mt-4">
                    <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Every service, every price</h1>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
                        The price listed is the self-pay price in USD. With insurance your cost is usually lower — we
                        verify your benefits before any treatment.
                    </p>
                </div>

                <div className="mt-8 overflow-x-auto">
                    <table className="w-full min-w-[34rem] text-sm">
                        <caption className="sr-only">Service catalog with prices and visit lengths</caption>
                        <thead>
                            <tr className="border-b border-zinc-200 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                                <th scope="col" className="py-2 pr-4">
                                    Service
                                </th>
                                <th scope="col" className="py-2 pr-4">
                                    Category
                                </th>
                                <th scope="col" className="py-2 pr-4">
                                    Price
                                </th>
                                <th scope="col" className="py-2 pr-4">
                                    Visit length
                                </th>
                                <th scope="col" className="py-2" />
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {services.map((service) => (
                                <tr key={service.id} className="align-middle">
                                    <th scope="row" className="py-3 pr-4 text-left font-medium text-zinc-900">
                                        {service.name}
                                        {service.new_patient_only ? (
                                            <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                                                New patients
                                            </span>
                                        ) : null}
                                    </th>
                                    <td className="py-3 pr-4 text-zinc-600">{service.category}</td>
                                    <td className="py-3 pr-4 font-semibold text-zinc-900">
                                        {priceLabel(service.price_cents)}
                                    </td>
                                    <td className="py-3 pr-4 text-zinc-600">
                                        {durationLabel(service.duration_minutes)}
                                    </td>
                                    <td className="py-3 text-right">
                                        <a
                                            className="rounded-lg border border-teal-600 px-3 py-1.5 font-semibold text-teal-700 transition hover:bg-teal-600 hover:text-white"
                                            href={`/services/${service.slug}`}
                                        >
                                            Details
                                        </a>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="mt-12">
                    <SectionHeading
                        title="Browse by category"
                        lead="Same services, grouped by the reason people come in."
                    />
                    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {services.map((service) => (
                            <ServiceCard key={service.id} service={service} />
                        ))}
                    </div>
                </div>
            </div>
        </ClinicLayout>
    );
}
