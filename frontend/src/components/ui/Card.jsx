export default function Card({ children, className = '', padding = 'p-5', ...props }) {
  return (
    <div
      className={`bg-white rounded-2xl border border-emerald-100/80 shadow-card ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
