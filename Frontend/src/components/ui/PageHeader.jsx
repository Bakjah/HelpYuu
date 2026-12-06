export default function PageHeader({ eyebrow, heading, description }) {
  return (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="page-heading">{heading}</h2>
      {description ? <p className="page-desc">{description}</p> : null}
    </>
  );
}
