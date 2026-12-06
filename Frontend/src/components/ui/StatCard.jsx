export default function StatCard({ label, value, onClick }) {
  const Element = onClick ? 'button' : 'div';

  return (
    <Element className="stat-card" type={onClick ? 'button' : undefined} onClick={onClick}>
      <p className="stat-card__label">{label}</p>
      <p className="stat-card__value">{value}</p>
    </Element>
  );
}
