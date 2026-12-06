export default function Topbar({ title, subtitle }) {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <h1 className="topbar__title">{title}</h1>
        <p className="topbar__subtitle">{subtitle}</p>
      </div>
    </header>
  );
}
