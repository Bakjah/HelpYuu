export default function DataTable({ columns, rows, emptyText = 'Nothing here yet.', ruled = false, roomy = false }) {
  const template = columns.map((column) => column.width).join(' ');
  const className = ['table', ruled && 'table--ruled', roomy && 'table--roomy'].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <div className="table__head" style={{ gridTemplateColumns: template }}>
        {columns.map((column) => (
          <span key={column.key}>{column.label}</span>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="table__empty">{emptyText}</p>
      ) : (
        rows.map((row, index) => (
          <div key={row.id ?? index} className="table__row" style={{ gridTemplateColumns: template }}>
            {columns.map((column) => (
              <span key={column.key}>{row[column.key]}</span>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
