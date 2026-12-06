import { useWorkerData } from '../hooks/useWorkerData';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import { offerStatusLabel, rupiah } from '../lib/format';

const COLUMNS = [
  { key: 'task', label: 'Task', width: '312fr' },
  { key: 'customer', label: 'Customer', width: '231fr' },
  { key: 'offer', label: 'Your offer', width: '219fr' },
  { key: 'status', label: 'Status', width: '292fr' },
];

export default function MyOffers() {
  const { snapshot } = useWorkerData();

  if (!snapshot) return null;

  const rows = snapshot.offers.map((offer) => ({
    id: offer.id,
    task: offer.task,
    customer: offer.customer,
    offer: rupiah(offer.price),
    status: offerStatusLabel(offer.status),
  }));

  return (
    <>
      <PageHeader
        eyebrow="Worker activity"
        heading="My submitted offers"
        description="Keep track of offers, counter-offers, and accepted tasks."
      />

      <section className="panel panel--table" style={{ marginTop: 12 }}>
        <h3 className="panel__title">Offer tracker</h3>
        <p className="panel__subtitle">Your latest price proposals</p>
        <DataTable columns={COLUMNS} rows={rows} emptyText="You have not sent any offer yet." roomy />
      </section>
    </>
  );
}
