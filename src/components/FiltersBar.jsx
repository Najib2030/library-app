export default function FiltersBar({ children }) {
  return <div className="filters-bar">{children}</div>;
}

export function FilterGroup({ label, children }) {
  return (
    <div className="filter-group">
      {label && <span className="filter-label">{label}</span>}
      {children}
    </div>
  );
}